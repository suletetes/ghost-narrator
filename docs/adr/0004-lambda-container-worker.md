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
- The image must be built and tested locally. No system ffmpeg exists in the current dev sandbox, so worker tests that need it are skipped with a stated reason.
- Alternative considered: ECS Fargate tasks. Not chosen because of added setup for short jobs. Revisit if clips outgrow 15 minutes.
