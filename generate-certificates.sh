#!/bin/bash

# Generate self-signed certificates for local HTTPS development
# These certificates will NOT be trusted by browsers by default
# You will need to manually accept the security warning

echo "Generating self-signed certificates for local HTTPS development..."
openssl req -nodes -new -x509 -keyout server.key -out server.cert -subj "/CN=localhost" -days 365

echo "Certificates generated:"
echo "- server.key (private key)"
echo "- server.cert (certificate)"
echo ""
echo "Note: When accessing your site, you will need to manually accept the security warning in your browser."
echo "This is normal for self-signed certificates used in development."