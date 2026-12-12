#!/bin/bash
# Starts the academy on 4111 with a pre-seeded demo student (real enrolment +
# real completed lessons), then keeps the server in the foreground so the
# browser tool can record it. Lives outside the repo: no project changes.
cd /workspace/global-ai-academy-2026 || exit 1
export PORT=4111
export DATA_DIR=/tmp/demo-data

node server/index.js > /tmp/demo-server.log 2>&1 &
SRV=$!

for i in $(seq 1 60); do
  if curl -sf http://127.0.0.1:4111/api/public/departments > /dev/null; then break; fi
  sleep 0.5
done

EMAIL="amina@globalacademy.test"
PASS="Demo-Learner-2026"

# Register the demo learner (409 is fine if the data dir already has her).
curl -s -c /tmp/cj.txt -X POST http://127.0.0.1:4111/api/auth/register \
  -H 'Content-Type: application/json' \
  -d "{\"fullName\":\"Amina Okonkwo\",\"email\":\"$EMAIL\",\"password\":\"$PASS\",\"country\":\"Kenya\",\"language\":\"en\"}" > /dev/null

curl -s -c /tmp/cj.txt -X POST http://127.0.0.1:4111/api/auth/login \
  -H 'Content-Type: application/json' \
  -d "{\"email\":\"$EMAIL\",\"password\":\"$PASS\"}" > /dev/null

# Real enrolment, then complete the first three lessons.
curl -s -b /tmp/cj.txt -X POST http://127.0.0.1:4111/api/courses/introduction-to-cybersecurity/enroll > /dev/null
for id in $(curl -s -b /tmp/cj.txt http://127.0.0.1:4111/api/courses/introduction-to-cybersecurity | jq -r '.lessons[0:3][].id'); do
  curl -s -b /tmp/cj.txt -X POST "http://127.0.0.1:4111/api/lessons/$id/complete" \
    -H 'Content-Type: application/json' -d '{"completed":true}' > /dev/null
done

echo "--- demo student ready ---"
curl -s -b /tmp/cj.txt http://127.0.0.1:4111/api/dashboard | jq -c '{user:.user.full_name, enrolled:(.enrolled|length), completed:(.completedLessons // .stats.completedLessons)}' 2>/dev/null

wait $SRV
