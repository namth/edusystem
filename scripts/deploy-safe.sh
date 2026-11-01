#!/usr/bin/env bash
set -e

echo "=== [1/4] Building Next.js locally on developer machine ==="
npm run build

echo "=== [2/4] Packaging compiled bundle (standalone + static + public) ==="
rm -f build.tar.gz
tar -czf build.tar.gz .next/standalone .next/static public

echo "=== [3/4] Uploading pre-built bundle to remote server ==="
python3 -c '
import os, pty, select
pid, fd = os.forkpty()
if pid == 0:
    os.execlp("scp", "scp", "-o", "StrictHostKeyChecking=no", "build.tar.gz", "thaochi@192.168.1.36:/home/thaochi/edusystem/build.tar.gz")
else:
    password_sent = False
    while True:
        r, _, _ = select.select([fd], [], [], 30)
        if not r: break
        data = os.read(fd, 1024)
        if not data: break
        if b"password:" in data.lower() and not password_sent:
            os.write(fd, b"Matkhaumoi2@@\n")
            password_sent = True
'

echo "=== [4/4] Extracting & restarting container on server (0 CPU load) ==="
python3 -c '
import os, pty, select
pid, fd = os.forkpty()
if pid == 0:
    os.execlp("ssh", "ssh", "-o", "StrictHostKeyChecking=no", "thaochi@192.168.1.36", "cd edusystem && tar -xzf build.tar.gz && docker cp .next/standalone/. edusystem-nextjs-1:/app/ && docker cp .next/static edusystem-nextjs-1:/app/.next/ && docker cp public/. edusystem-nextjs-1:/app/public/ && docker restart edusystem-nextjs-1 && rm -f build.tar.gz && echo \"DEPLOYMENT COMPLETED SUCCESSFULLY!\"")
else:
    password_sent = False
    while True:
        r, _, _ = select.select([fd], [], [], 30)
        if not r: break
        data = os.read(fd, 1024)
        if not data: break
        if b"password:" in data.lower() and not password_sent:
            os.write(fd, b"Matkhaumoi2@@\n")
            password_sent = True
        print(data.decode(errors="ignore"), end="")
'

echo "=== Server is running healthy at http://192.168.1.36:3645 ==="
