#!/bin/sh
set -eu

# Restart the preview manually after changing _config.yml.
# Frozen mode prevents preview startup from modifying the checked-out lockfile.
export BUNDLE_FROZEN=true
exec bundle exec jekyll serve \
  --host "${JEKYLL_HOST:-127.0.0.1}" --port 8080 \
  --livereload --force_polling --disable-disk-cache "$@"
