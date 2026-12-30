"""Serialize website dependency delivery using only GitHub's API.

Run from the default branch, never from a PR checkout. A non-force ref update
publishes a commit with the EXACT tested tree; concurrent main changes reject it.
No PAT, native auto-merge setting, untrusted artifacts or PR code execution.
"""
import base64
import json
import os
import re
import time
import urllib.error
import urllib.parse
import urllib.request


WORKFLOW = "platform.yml"
BOT_ID = 49699333
FILES = {
    "website/package.json", "website/package-lock.json",
    "website/services/api/package.json", "website/services/api/package-lock.json",
}
JOBS = {
    "Workflow syntax and expressions",
    "Website tests, types and Pages export",
    "Pages browser tests on desktop and mobile",
    "Account API tests and build",
    "Authoritative game service tests",
    "Locked AI worker tests",
    "Real stack, recovery and image delivery",
}


def eligible(pr, repository):
    return (
        pr["state"] == "open" and not pr["draft"]
        and pr["user"]["id"] == BOT_ID
        and pr["user"]["login"] == "dependabot[bot]"
        and pr["user"]["type"] == "Bot"
        and pr["base"]["ref"] == "main"
        and pr["head"]["repo"] is not None
        and pr["head"]["repo"]["full_name"] == repository
        and pr["base"]["repo"]["full_name"] == repository
        and pr["head"]["ref"].startswith("dependabot/npm_and_yarn/website/")
    )


def safe_files(files):
    return bool(files) and all(
        f["filename"] in FILES and f["status"] == "modified"
        and "previous_filename" not in f for f in files
    )


def dependency_only(before, after):
    """Reject script/config/name changes and non-registry dependency sources."""
    a, b = json.loads(before), json.loads(after)
    changed = False
    for key in ("dependencies", "devDependencies", "optionalDependencies", "peerDependencies"):
        old, new = a.pop(key, {}), b.pop(key, {})
        # Dependabot updates existing dependencies; additions/removals need review.
        if old.keys() != new.keys():
            return False
        for name, version in new.items():
            if old[name] != version:
                changed = True
                if not isinstance(version, str) or not re.fullmatch(r"[~^]?[0-9]+\.[0-9]+\.[0-9]+(?:-[0-9A-Za-z.-]+)?", version):
                    return False
    return a == b and changed


class GitHub:
    def __init__(self):
        self.repository = os.environ["GITHUB_REPOSITORY"]
        self.token = os.environ["GH_TOKEN"]

    def call(self, method, path, data=None):
        req = urllib.request.Request(
            f"https://api.github.com/repos/{self.repository}/{path}",
            method=method,
            data=None if data is None else json.dumps(data).encode(),
            headers={"Authorization": f"Bearer {self.token}",
                     "Accept": "application/vnd.github+json",
                     "X-GitHub-Api-Version": "2022-11-28",
                     "Content-Type": "application/json"},
        )
        try:
            with urllib.request.urlopen(req, timeout=30) as response:
                raw = response.read()
                return json.loads(raw) if raw else None
        except urllib.error.HTTPError as error:
            # Do not print request headers, credentials or dependency content.
            raise RuntimeError(f"GitHub API {method} {path.split('?')[0]} returned {error.code}") from None

    def pages(self, path, key=None):
        result = []
        for page in range(1, 101):
            sep = "&" if "?" in path else "?"
            value = self.call("GET", f"{path}{sep}per_page=100&page={page}")
            batch = value[key] if key else value
            result.extend(batch)
            if len(batch) < 100:
                return result
        raise RuntimeError("Pagination limit reached; refusing partial validation")

    def main_sha(self):
        return self.call("GET", "git/ref/heads/main")["object"]["sha"]

    def dispatch(self, ref):
        self.call("POST", f"actions/workflows/{WORKFLOW}/dispatches", {"ref": ref})

    def file(self, path, sha):
        content = self.call("GET", f"contents/{path}?ref={sha}")
        if content.get("encoding") != "base64":
            raise RuntimeError("Unsupported manifest encoding")
        return base64.b64decode(content["content"]).decode()


def deliver(api, log=print):
    # A prior bot merge may have succeeded while the following dispatch failed.
    # Always recover that hand-off before considering another dependency update.
    main = api.main_sha()
    main_runs = api.pages(f"actions/workflows/{WORKFLOW}/runs?head_sha={main}", "workflow_runs")
    main_runs = [r for r in main_runs if r["head_branch"] == "main" and r["event"] in ("push", "workflow_dispatch")]
    if not main_runs:
        api.dispatch("main")
        log("Queued validation of current main before further delivery.")
        return
    latest = max(main_runs, key=lambda r: r["id"])
    if latest["status"] != "completed" or latest["conclusion"] != "success":
        log("Waiting: current main must pass the full platform workflow.")
        return
    pulls = api.pages("pulls?state=open&base=main&sort=created&direction=asc")
    for summary in pulls:
        pr = api.call("GET", f"pulls/{summary['number']}")
        if not eligible(pr, api.repository):
            continue
        number, head, branch = pr["number"], pr["head"]["sha"], pr["head"]["ref"]
        files = api.pages(f"pulls/{number}/files")
        if not safe_files(files):
            log(f"PR #{number}: skipped; changes exceed website npm dependency scope.")
            continue
        manifests = [f["filename"] for f in files if f["filename"].endswith("/package.json")]
        if any(not dependency_only(api.file(path, main), api.file(path, head)) for path in manifests):
            log(f"PR #{number}: skipped; manifest changes require engineering review.")
            continue
        comparison = api.call("GET", f"compare/{main}...{head}")
        if comparison["merge_base_commit"]["sha"] != main:
            if pr["mergeable"] is not True:
                log(f"PR #{number}: blocked by conflict or unresolved mergeability; no files overwritten.")
                continue
            api.call("PUT", f"pulls/{number}/update-branch", {"expected_head_sha": head})
            for _ in range(9):
                time.sleep(5)
                updated = api.call("GET", f"pulls/{number}")
                if updated["head"]["sha"] != head:
                    api.dispatch(branch)
                    log(f"PR #{number}: synchronized with main; queued full platform checks.")
                    return
            raise RuntimeError(f"PR #{number}: branch update pending; next scheduled run will resume")
        runs = api.pages(f"actions/workflows/{WORKFLOW}/runs?head_sha={head}", "workflow_runs")
        runs = [r for r in runs if r["head_repository"]["full_name"] == api.repository
                and r["head_branch"] == branch and r["event"] in ("pull_request", "workflow_dispatch")]
        if not runs:
            api.dispatch(branch)
            log(f"PR #{number}: queued full platform checks for the current tree.")
            return
        run = max(runs, key=lambda r: r["id"])
        if run["status"] != "completed" or run["conclusion"] != "success":
            log(f"PR #{number}: waiting or failing checks; merge withheld.")
            continue
        jobs = api.pages(f"actions/runs/{run['id']}/jobs?filter=latest", "jobs")
        if not JOBS.issubset({j["name"] for j in jobs if j["conclusion"] == "success"}):
            log(f"PR #{number}: missing required successful platform jobs; merge withheld.")
            continue
        fresh = api.call("GET", f"pulls/{number}")
        if not eligible(fresh, api.repository) or fresh["head"]["sha"] != head or api.main_sha() != main:
            log("Repository changed during verification; next run will re-evaluate.")
            return
        # Only an actual tested tree is committed. The old main parent makes the
        # non-force ref update an atomic race guard: divergent main => HTTP 422.
        tree = api.call("GET", f"git/commits/{head}")["tree"]["sha"]
        merge = api.call("POST", "git/commits", {
            "message": f"Merge pull request #{number}: verified website dependency update",
            "tree": tree, "parents": [main, head],
        })
        api.call("PATCH", "git/refs/heads/main", {"sha": merge["sha"], "force": False})
        # GITHUB_TOKEN pushes do not start push workflows. Dispatch is explicit.
        api.dispatch("main")
        log(f"PR #{number}: delivered tested tree to main ({merge['sha']}); release checks queued.")
        return
    log("No additional eligible dependency update is ready for delivery.")


if __name__ == "__main__":
    lines = []
    try:
        deliver(GitHub(), lambda message: (print(message), lines.append(message)))
    finally:
        if os.environ.get("GITHUB_STEP_SUMMARY"):
            with open(os.environ["GITHUB_STEP_SUMMARY"], "a", encoding="utf-8") as output:
                output.write("### Website dependency delivery\n\n" + "\n\n".join(lines) + "\n")
