import copy
import importlib.util
import json
from pathlib import Path
import unittest

spec = importlib.util.spec_from_file_location("delivery", Path(__file__).parents[1] / "dependency_delivery.py")
delivery = importlib.util.module_from_spec(spec)
spec.loader.exec_module(delivery)


def pull():
    repo = {"full_name": "owner/repo"}
    return {"number": 1, "state": "open", "draft": False, "mergeable": True,
            "user": {"id": delivery.BOT_ID, "login": "dependabot[bot]", "type": "Bot"},
            "base": {"ref": "main", "repo": repo},
            "head": {"repo": repo, "ref": "dependabot/npm_and_yarn/website/example", "sha": "head"}}


class FakeGitHub:
    repository = "owner/repo"

    def __init__(self):
        self.pr = pull()
        self.writes = []
        self.raced = False
        self.missing_job = False
        self.reject_ref = False
        self.main_reads = 0

    def main_sha(self):
        self.main_reads += 1
        return "raced" if self.raced and self.main_reads > 1 else "main"

    def dispatch(self, ref):
        self.writes.append(("dispatch", ref))

    def file(self, path, sha):
        return json.dumps({"scripts": {"test": "test"}, "dependencies": {"x": "1.0.0" if sha == "main" else "1.0.1"}})

    def pages(self, path, key=None):
        if path.startswith("pulls?"):
            return [self.pr]
        if path.endswith("/files"):
            return [{"filename": "website/package.json", "status": "modified"}]
        if path.startswith("actions/workflows/"):
            return [{"id": 1, "head_branch": "main" if "head_sha=main" in path else self.pr["head"]["ref"],
                     "head_repository": {"full_name": self.repository}, "event": "workflow_dispatch",
                     "status": "completed", "conclusion": "success"}]
        if "/jobs?" in path:
            names = sorted(delivery.JOBS)
            return [{"name": n, "conclusion": "success"} for n in (names[1:] if self.missing_job else names)]
        raise AssertionError(path)

    def call(self, method, path, data=None):
        if method != "GET":
            self.writes.append((method, path, data))
            if path == "git/commits":
                return {"sha": "tested-merge"}
            if self.reject_ref:
                raise RuntimeError("GitHub API PATCH git/refs/heads/main returned 422")
            return {}
        if path.startswith("git/commits/"):
            return {"tree": {"sha": "tested-tree"}}
        if path.startswith("pulls/"):
            return self.pr
        if path.startswith("compare/"):
            return {"merge_base_commit": {"sha": "main"}}
        raise AssertionError(path)


class DeliveryTests(unittest.TestCase):
    def test_same_repo_bot_only(self):
        self.assertTrue(delivery.eligible(pull(), "owner/repo"))
        for key, value in [("id", 123), ("login", "someone"), ("type", "User")]:
            pr = pull(); pr["user"][key] = value
            self.assertFalse(delivery.eligible(pr, "owner/repo"))
        pr = pull(); pr["head"]["repo"] = {"full_name": "attacker/fork"}
        self.assertFalse(delivery.eligible(pr, "owner/repo"))

    def test_extension_and_workflow_edits_are_excluded(self):
        for path in [".github/workflows/ci.yml", "background.js", ".github/scripts/dependency_delivery.py", "website/app/page.tsx"]:
            self.assertFalse(delivery.safe_files([{"filename": path, "status": "modified"}]))
        self.assertFalse(delivery.safe_files([]))
        self.assertFalse(delivery.safe_files([{"filename": "website/package.json", "status": "renamed", "previous_filename": "background.js"}]))

    def test_manifest_scripts_and_dependency_sources(self):
        old = {"scripts": {"build": "next build"}, "dependencies": {"x": "^1.0.0"}}
        new = copy.deepcopy(old); new["dependencies"]["x"] = "^1.0.1"
        self.assertTrue(delivery.dependency_only(json.dumps(old), json.dumps(new)))
        for version in ["file:../x", "https://example.test/x.tgz", "git+https://example.test/x", "npm:other@1.0.0", 2]:
            changed = copy.deepcopy(new); changed["dependencies"]["x"] = version
            self.assertFalse(delivery.dependency_only(json.dumps(old), json.dumps(changed)))
        new["scripts"]["postinstall"] = "dangerous"
        self.assertFalse(delivery.dependency_only(json.dumps(old), json.dumps(new)))

    def test_publish_exact_tested_tree_and_explicitly_dispatch(self):
        api = FakeGitHub(); delivery.deliver(api, lambda _: None)
        self.assertEqual(api.writes, [
            ("POST", "git/commits", {"message": "Merge pull request #1: verified website dependency update", "tree": "tested-tree", "parents": ["main", "head"]}),
            ("PATCH", "git/refs/heads/main", {"sha": "tested-merge", "force": False}),
            ("dispatch", "main"),
        ])

    def test_missing_required_job_cannot_merge(self):
        api = FakeGitHub(); api.missing_job = True
        delivery.deliver(api, lambda _: None)
        self.assertEqual(api.writes, [])

    def test_main_race_detected_before_commit(self):
        api = FakeGitHub(); api.raced = True
        delivery.deliver(api, lambda _: None)
        self.assertEqual(api.writes, [])

    def test_atomic_ref_rejection_cannot_dispatch_or_force_push(self):
        api = FakeGitHub(); api.reject_ref = True
        with self.assertRaises(RuntimeError):
            delivery.deliver(api, lambda _: None)
        self.assertEqual(len(api.writes), 2)
        self.assertFalse(api.writes[-1][2]["force"])


if __name__ == "__main__":
    unittest.main()
