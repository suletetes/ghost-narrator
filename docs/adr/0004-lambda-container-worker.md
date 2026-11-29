# ADR 0004: Lambda container image for the ffmpeg worker

- **Status:** Accepted
- **Date:** 2026-11-11
- **Owner:** suletetes
- **Related:** REQ-ING-002, REQ-SHT-001, REQ-SEC-006

## Context

Shot detection, title-card detection, speech maps and keyframes need ffmpeg. Lambda supports container images. A Lambda invocation has a 15 minute limit.

## Decision

Package the worker as a Lambda container image with ffmpeg. Limit input to short clips so a run fits the limit. Keep the ffmpeg logic in code shared with the local MCP server so both behave the same.

## Consequences

- No servers to patch or keep running.
- Long films do not fit. The product is for short clips, and the limit is shown in the UI (REQ-ING-002).
- The image must be built and tested locally. At the 2026-11-11 decision date no system ffmpeg was available; worker tests skip with a stated reason when ffmpeg or ffprobe are not on `PATH`. The deployed image now carries static ffmpeg 7.0.2.
- Alternative considered: ECS Fargate tasks. Not chosen because of added setup for short jobs. Revisit if clips outgrow 15 minutes.
