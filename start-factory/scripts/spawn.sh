#!/usr/bin/env bash
# Start one implement-factory run for one ticket in a detached tmux session.
# Usage: spawn.sh <ticket-id> <ticket-url> <repo-root> [model]
# Exit codes: 0 started, 3 a session for this ticket already exists, 1 error.
set -euo pipefail

ticket_id="${1:?ticket id required}"
ticket_url="${2:?ticket url required}"
repo_root="${3:?repo root required}"
model="${4:-sonnet}"

if ! [[ "$ticket_id" =~ ^[A-Za-z0-9_-]+$ ]]; then
  echo "invalid ticket id: $ticket_id" >&2; exit 1
fi
if ! [[ "$ticket_url" =~ ^https?://[A-Za-z0-9._~:/?#@!\$\&\'\(\)*+,\;=%-]+$ ]] || [[ "$ticket_url" == *"'"* ]]; then
  echo "invalid ticket url: $ticket_url" >&2; exit 1
fi
command -v tmux >/dev/null || { echo "tmux is not installed" >&2; exit 1; }
command -v claude >/dev/null || { echo "claude is not installed" >&2; exit 1; }
[ -d "$repo_root/.git" ] || [ -f "$repo_root/.git" ] || { echo "not a git checkout: $repo_root" >&2; exit 1; }

session="implement-factory-${ticket_id}"
if tmux has-session -t "=$session" 2>/dev/null; then
  echo "session already exists: $session"; exit 3
fi

log_dir="${FACTORY_EVIDENCE_DIR:-$HOME/Desktop/factory}/logs"
mkdir -p "$log_dir"
log="$log_dir/${session}.log"

tmux new-session -d -s "$session" -c "$repo_root" \
  "claude --model '$model' --dangerously-skip-permissions '/implement-factory $ticket_url'"
tmux pipe-pane -t "$session" -o "cat >> '$log'"

echo "started $session (model $model, log $log)"
