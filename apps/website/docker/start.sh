#!/bin/sh
set -eu

# Without these two addresses the site would start, then show no product and no photo.
: "${API_URL:?Set API_URL, the API as this server reaches it, for example http://api:8080/api/v1}"
: "${PUBLIC_API_URL:?Set PUBLIC_API_URL, the API as a visitor reaches it, for example https://api.example.com/api/v1}"

exec node server/index.mjs
