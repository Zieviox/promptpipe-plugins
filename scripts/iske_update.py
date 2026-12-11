#!/usr/bin/env python3
"""Bring Iske (github.com/Zieviox/iske) into the screen plugin at a pinned version: downloads its
Preact build (wrappers/js/preact/dist/iske-preact.js) at that tag, branch or commit into
runtime-screen/vendor/iske.js, writes the exact commit to runtime-screen/vendor/iske.version,
and rebuilds catalogue.json. Run it from anywhere; then bump runtime-screen's version, commit,
and sign the catalogue as usual.

  iske_update.py            the pinned commit again (checks the file matches it)
  iske_update.py main       Iske's newest main
  iske_update.py v0.2.0     a tag (or any commit id)

The new Iske stays only if promptpipe's decision checks pass (test/test_decisions.js, rule 5 of
design/DECISIONS.md); otherwise the old one comes back and the failing checks are shown: ask Gtex.
PP_LOADER names the app's loader folder when promptpipe isn't beside this repo.

Needs git, network and node. NOT TESTED on the phone, up for refinement (2026-11-29)."""
import os, subprocess, sys, urllib.request

REPO = "https://github.com/Zieviox/iske"
FILE = "wrappers/js/preact/dist/iske-preact.js"
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
VENDOR = os.path.join(ROOT, "runtime-screen", "vendor")
PIN = os.path.join(VENDOR, "iske.version")


def commit_of(ref):
    """A tag or branch to its commit id; a commit id stays as it is."""
    if len(ref) == 40 and all(c in "0123456789abcdef" for c in ref):
        return ref
    out = subprocess.run(["git", "ls-remote", REPO, ref, f"{ref}^{{}}"], capture_output=True, text=True, check=True).stdout
    lines = [l.split("\t") for l in out.splitlines() if l]
    if not lines:
        sys.exit(f"Iske has no tag or branch called {ref}")
    peeled = [sha for sha, name in lines if name.endswith("^{}")]
    return (peeled or [lines[0][0]])[0]


def vendor_write(body, pin):
    """Iske's build and its pin into runtime-screen/vendor."""
    open(os.path.join(VENDOR, "iske.js"), "wb").write(body)
    open(PIN, "w").write(pin)


def decisions_check():
    """True when every decision check passes on the vendored Iske (red: the output is shown)."""
    test = os.path.join(ROOT, "test", "test_decisions.js")
    run = subprocess.run(["node", "--test", test], cwd=ROOT, capture_output=True, text=True)
    if run.returncode:
        print(run.stdout[-4000:])
    return run.returncode == 0


def main():
    ref = sys.argv[1] if len(sys.argv) > 1 else open(PIN).read().split()[0]
    sha = commit_of(ref)
    url = f"https://raw.githubusercontent.com/Zieviox/iske/{sha}/{FILE}"
    body = urllib.request.urlopen(url).read()
    old = (open(os.path.join(VENDOR, "iske.js"), "rb").read(), open(PIN).read())
    vendor_write(body, f"{sha} {ref}\n")
    if not decisions_check():
        vendor_write(*old)
        sys.exit(f"Iske {ref} turns decision checks red: the old Iske is back. Ask Gtex first.")
    print(f"runtime-screen/vendor/iske.js <- Iske {ref} ({sha[:7]}), {len(body) // 1024} KB")
    subprocess.run([sys.executable, os.path.join(ROOT, "scripts", "catalogue_build.py")], check=True)


if __name__ == "__main__":
    main()
