# How attention works

> A clean diagram of attention: one query looks at a row of keys, becomes
> weights, and mixes the values.

## tokens
Start with a row of tokens. [#query] Pick one token as the query.

## keys
Every other token is a key. [#keys] The query compares itself with each key.

## scores
Each comparison produces a score. [#scores]

## weights
Softmax turns the scores into weights that sum to one. [#weights]

## output
Weight the values and sum them into a new representation. [#output]
