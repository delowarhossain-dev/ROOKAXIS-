FROM rust:1.97-bookworm AS build
WORKDIR /app
COPY services/game/Cargo.toml services/game/Cargo.lock ./
COPY services/game/src ./src
RUN cargo build --release --locked
FROM debian:bookworm-slim
RUN useradd --system --uid 10001 game
COPY --from=build /app/target/release/rookaxis-game /usr/local/bin/rookaxis-game
USER game
EXPOSE 4001
CMD ["rookaxis-game"]
