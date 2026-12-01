# How HTTPS protects a password

> What HTTPS protects on the wire, what the certificate proves, and what the server can still see.

## problem
Sending a password over plain HTTP is like writing it on a postcard. [#problem-focus] Every network hop can read it.

## identity
HTTPS begins with identity. [#identity-focus] The server presents a certificate, and the browser checks its signature and the hostname.

## keys
Next they agree on a session key. [#keys-focus] Each side contributes to it, but the finished key is never sent across the network.

## encrypt
The browser encrypts the request with that key. [#encrypt-focus] The password becomes ciphertext, and an authentication tag is attached.

## decrypt
Only the server can decrypt the request. [#decrypt-focus] The password exists inside the server, which should still hash it before storing it.

## integrity
The tag proves the request was not changed in transit. [#integrity-focus] It does not prove the site is honest.

## check
Before the recap, what does the certificate prove? [#check-focus]

## summary
So HTTPS protects the wire, verifies the server, and detects tampering. [#summary-focus] It does not hide the password from the server, and a padlock does not prove the site is honest.
