FROM rust:1-slim-bookworm AS build
WORKDIR /app
COPY Cargo.toml Cargo.lock ./
COPY src ./src
RUN cargo build --release --locked

FROM debian:bookworm-slim
RUN useradd --system --no-create-home catchus
COPY --from=build /app/target/release/catchus-backend /usr/local/bin/catchus-backend
USER catchus
EXPOSE 8080
CMD ["catchus-backend"]
