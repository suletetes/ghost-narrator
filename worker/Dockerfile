# Worker image: ffmpeg, ffprobe, and the core and worker sources (ghost-narrator design 10.1).
#
# Build from the repository root, because the worker imports the core package:
#   docker build -f worker/Dockerfile --build-arg FFMPEG_IMAGE=<image> .
#
# FFMPEG_IMAGE has no default. It must be an image that holds static ffmpeg and ffprobe in
# /usr/local/bin, pinned by digest. The owner chooses it (impl-plan item 26, B4).
#
# Status: written, not built. Docker does not run in the development environment. There is no
# Lambda entry point yet, so the image has no CMD. The entry point and the DynamoDB repository are
# later tasks (T-025).
ARG FFMPEG_IMAGE
FROM ${FFMPEG_IMAGE} AS ffmpeg

FROM public.ecr.aws/lambda/nodejs:22
COPY --from=ffmpeg /usr/local/bin/ffmpeg /usr/local/bin/ffprobe /usr/local/bin/
WORKDIR ${LAMBDA_TASK_ROOT}
COPY package.json package-lock.json ./
COPY core/ ./core/
COPY worker/ ./worker/
RUN npm ci --omit=dev --workspace @ghost-narrator/worker --include-workspace-root=false
