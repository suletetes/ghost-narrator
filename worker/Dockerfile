# Worker image: ffmpeg, ffprobe, and the core and worker sources (ghost-narrator design 10.1).
#
# Build from the repository root, because the worker imports the core package:
#   docker build -f worker/Dockerfile --build-arg FFMPEG_IMAGE=<image> .
#
# FFMPEG_IMAGE has no default. It must be an image that holds static ffmpeg and ffprobe in
# /usr/local/bin, pinned by digest (`name@sha256:...`). The owner chooses it (impl-plan item 26, B4).
# Manual check, not enforced by any script: confirm the value contains `@sha256:` before the build.
#
# The build stage bundles worker/src/lambda.ts into one CommonJS file. The image runs that file
# with the handler `lambda.handler`, so the Lambda runtime needs no TypeScript loader.
#
# Status: written, not built. Docker does not run in the development environment, so the image
# is unverified here. The bundle step is checked with esbuild, and the handler with fake adapters.
ARG FFMPEG_IMAGE
FROM ${FFMPEG_IMAGE} AS ffmpeg

FROM public.ecr.aws/lambda/nodejs:22 AS build
WORKDIR /build
COPY package.json package-lock.json ./
COPY core/ ./core/
COPY worker/ ./worker/
RUN npm ci --workspace @ghost-narrator/worker --include-workspace-root=false
RUN ./node_modules/.bin/esbuild worker/src/lambda.ts --bundle --platform=node --target=node22 --format=cjs --outfile=dist/lambda.js

FROM public.ecr.aws/lambda/nodejs:22
COPY --from=ffmpeg /usr/local/bin/ffmpeg /usr/local/bin/ffprobe /usr/local/bin/
WORKDIR ${LAMBDA_TASK_ROOT}
COPY --from=build /build/dist/lambda.js ./lambda.js
CMD ["lambda.handler"]
