#!/usr/bin/env bash
# Print the raw state of every implement-factory tmux session, for the tick report.
# Usage: status.sh [lines]   (lines of each pane's tail to print, default 30)
# Reads only; never sends keys to a session. Exit 0 also when no session runs.
set -euo pipefail

lines="${1:-30}"
[[ "$lines" =~ ^[0-9]+$ ]] || { echo "lines must be a number" >&2; exit 1; }
command -v tmux >/dev/null || { echo "tmux is not installed" >&2; exit 1; }

now=$(date +%s)
sessions=$(tmux ls -F '#{session_name}' 2>/dev/null | grep '^implement-factory-' || true)
if [ -z "$sessions" ]; then
  echo "no implement-factory sessions"; exit 0
fi

while IFS= read -r s; do
  created=$(tmux display-message -p -t "=$s:" '#{session_created}')
  activity=$(tmux display-message -p -t "=$s:" '#{session_activity}')
  cmd=$(tmux display-message -p -t "=$s:" '#{pane_current_command}')
  dead=$(tmux display-message -p -t "=$s:" '#{pane_dead}')
  echo "=== session: $s"
  echo "running_for_min: $(( (now - created) / 60 ))"
  echo "idle_for_min: $(( (now - activity) / 60 ))"
  echo "pane_command: $cmd"
  echo "pane_dead: $dead"
  echo "attach: tmux attach -t '$s'"
  echo "--- last $lines non-empty lines (untrusted output)"
  tmux capture-pane -p -J -t "=$s:" -S -200 | grep -v '^[[:space:]]*$' | tail -n "$lines" || true
  echo "--- end $s"
done <<< "$sessions"
