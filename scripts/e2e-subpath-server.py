"""Serve the app under the base path production uses, for the e2e suite.

The deployment is a GitHub project page: the app lives at /nur-al-dhikr/, so
every cached shell entry is stored under that prefix and
`self.registration.scope` ends with a slash after it. The main e2e server
serves the repo at the site root, where a path comparison that forgets the
scope still passes - which is how a worker that never deleted a stale cache
looked fine for months.

This server strips the prefix before resolving the file, so the app behaves
exactly as it does on the deployment while the files stay in the repo. One
spec needs it; the class it asserts cannot be asserted at the root.
"""
import sys
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler

PREFIX = '/nur-al-dhikr'


class Handler(SimpleHTTPRequestHandler):
    def translate_path(self, path):
        if path == PREFIX or path.startswith(PREFIX + '/'):
            path = path[len(PREFIX):] or '/'
        return super().translate_path(path)


if __name__ == '__main__':
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8124
    ThreadingHTTPServer(('127.0.0.1', port), Handler).serve_forever()
