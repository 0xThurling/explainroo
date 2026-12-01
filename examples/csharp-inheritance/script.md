# How C# inheritance works

> Inheritance expresses an is-a relationship: a derived class reuses a base
> class and can specialize it.

## base
Inheritance starts with a base class. It holds the members every subtype shares.

## derived
In C#, a colon means is-a. `Dog : Animal` means a Dog is an Animal. [#isa]

## override
A virtual method can be overridden. [#virtual] The derived class supplies its own body, and base calls the shared one.

## abstract
An abstract member has no body. [#abstract] Every concrete derived class must provide an implementation.

## polymorphism
A base reference can point to a derived object. [#dispatch] The virtual call reaches the derived override.

## summary
Use inheritance for is-a. [#remember] Override virtual or abstract members, and prefer composition for {has-a|has a}.
