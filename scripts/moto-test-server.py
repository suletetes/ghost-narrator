#!/usr/bin/env python3
"""A test-only Moto server with three extensions that stock Moto 5.2.5 lacks.

Run `python scripts/moto-test-server.py --help` for options. The extended suites in
`worker/test/emulator-extensions.test.ts` need this server; the other emulator suites work
against a plain `moto_server` too.

The extensions are deliberately small and service specific:

1. Lambda uses Moto's no-Docker backend. Moto's Docker execution path pulls the retired
   `lambci/lambda:<runtime>` images, which are no longer on Docker Hub. The simple backend
   exercises the invoke request and response over HTTP without running function code.

2. Bedrock Runtime answers `Converse`. Moto implements only `InvokeModel`. The stub returns a
   valid Converse response that echoes the last user text, so the SDK and the worker adapter
   are exercised over HTTP.

3. S3 rejects presigned GET and HEAD requests whose `X-Amz-Date` plus `X-Amz-Expires` have
   passed. Stock Moto ignores expiry, so a URL that real S3 rejects would still return 200.

4. The no-Docker Lambda backend echoes the event. The Booth caller expects a reply of the form
   `{ ok: true, value }`, so the stub wraps the event in that shape. Function code is still not
   executed; this exercises the SDK call and the caller's reply parsing over HTTP.

A role with a Lambda trust policy is created at startup so CreateFunction succeeds. Nothing
here emulates real AWS behaviour beyond those three points. Use a real account for that.
"""

import argparse
import json
import os
import sys
from datetime import datetime, timezone

import moto

if moto.__version__ != "5.2.5":
    raise SystemExit(
        f"This launcher patches Moto 5.2.5 internals; found {moto.__version__}. "
        "Update the extensions before using another version."
    )

from moto.core.config import default_user_config  # noqa: E402

default_user_config["lambda"]["use_docker"] = False

from moto.bedrockruntime.responses import BedrockRuntimeResponse  # noqa: E402
from moto.awslambda_simple.models import LambdaSimpleBackend  # noqa: E402
from moto.core.responses import ActionResult  # noqa: E402
from moto.iam.models import iam_backends  # noqa: E402
from moto.s3.responses import S3Response  # noqa: E402
from moto.server import main  # noqa: E402

ROLE_NAME = "moto-lambda-role"
ASSUME_ROLE_POLICY = json.dumps(
    {
        "Version": "2012-10-17",
        "Statement": [
            {
                "Effect": "Allow",
                "Principal": {"Service": "lambda.amazonaws.com"},
                "Action": "sts:AssumeRole",
            }
        ],
    }
)


def converse(self):
    """Return a Converse response that echoes the last user text block."""
    payload = self.body
    if isinstance(payload, bytes):
        payload = payload.decode("utf-8")
    try:
        data = json.loads(payload)
    except Exception:
        data = {}
    last = ""
    for message in data.get("messages", []):
        for block in message.get("content", []):
            if "text" in block:
                last = block["text"]
    return ActionResult(
        {
            "output": {
                "message": {"role": "assistant", "content": [{"text": last}]},
            },
            "stopReason": "end_turn",
            "usage": {"inputTokens": 1, "outputTokens": 1, "totalTokens": 2},
        }
    )


BedrockRuntimeResponse.converse = converse


def expired(query):
    """True when a presigned query carries an expiration that has already passed."""
    date = query.get("X-Amz-Date") or query.get("x-amz-date")
    seconds = query.get("X-Amz-Expires") or query.get("x-amz-expires")
    if not date or not seconds:
        return False
    try:
        signed_at = datetime.strptime(date[0], "%Y%m%dT%H%M%SZ").replace(tzinfo=timezone.utc)
        lifetime = int(seconds[0])
    except (ValueError, TypeError, IndexError):
        return False
    return (datetime.now(timezone.utc) - signed_at).total_seconds() > lifetime


def access_denied():
    body = (
        '<?xml version="1.0" encoding="UTF-8"?>'
        "<Error><Code>AccessDenied</Code><Message>Request has expired</Message></Error>"
    )
    return 403, {"Content-Type": "application/xml"}, body


original_get_object = S3Response.get_object
original_head_object = S3Response.head_object


def guarded_get_object(self):
    if expired(self.querystring):
        return access_denied()
    return original_get_object(self)


def guarded_head_object(self, bucket_name, query, key_name, headers):
    if expired(query):
        return access_denied()
    return original_head_object(self, bucket_name, query, key_name, headers)


S3Response.get_object = guarded_get_object
S3Response.head_object = guarded_head_object


def worker_reply_invoke(self, function_name, qualifier, body, headers, response_headers):
    """Return the reply shape the Booth caller parses, with the event as its value."""
    try:
        event = json.loads(body or "{}")
    except (ValueError, TypeError):
        event = {}
    return json.dumps({"ok": True, "value": event}).encode("utf-8")


LambdaSimpleBackend.invoke = worker_reply_invoke


def create_role():
    backend = iam_backends["123456789012"]["aws"]
    backend.create_role(
        role_name=ROLE_NAME,
        assume_role_policy_document=ASSUME_ROLE_POLICY,
        path="/",
        permissions_boundary=None,
        description="Test role for the extended Moto server",
        tags=[],
        max_session_duration=None,
    )
    return f"arn:aws:iam::123456789012:role/{ROLE_NAME}"


def main_with_extensions():
    parser = argparse.ArgumentParser(description="Moto server with the three test extensions")
    parser.add_argument("--host", default="127.0.0.1", help="Bind address, default 127.0.0.1")
    parser.add_argument("--port", type=int, default=5001, help="Port, default 5001")
    args = parser.parse_args()
    role = create_role()
    print(f"extended Moto ready on {args.host}:{args.port} with role {role}", flush=True)
    os.environ["MOTO_TEST_ROLE_ARN"] = role
    sys.argv = ["moto_server", "-H", args.host, "-p", str(args.port)]
    main()


if __name__ == "__main__":
    main_with_extensions()
