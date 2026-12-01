# How C# inheritance works

> What inheritance is for, how derived classes reuse and specialize a base class, and how virtual dispatch changes the call.

## classes
A class is a blueprint for an object. [#classes-focus] It bundles state, like a name and age, with behavior, like a Speak method.

## derived
A derived class names a base class after a colon. [#derived-focus] Dog : Animal means Dog inherits Animal's accessible members instead of repeating them.

## isa
This is an is-a relationship. [#isa-focus] A Dog is an Animal, so code that needs an Animal can accept a Dog. Not every Animal is a Dog, though.

## override
Mark the base method virtual. [#override-focus] The derived class uses override to replace its body while keeping the same signature.

## basecall
A derived override can still call the base version with {base.Speak|base speak}. [#basecall-focus] That lets Dog keep the shared behavior and add its own.

## abstract
An abstract member has no body. [#abstract-focus] Every concrete derived class must provide one, so the base can require behavior without choosing it.

## polymorphism
A variable of type Animal can point to a Dog. [#polymorphism-focus] At runtime, the virtual call reaches {Dog.Speak|Dog speak} and prints Woof. That is polymorphism.

## summary
So use inheritance when a derived type really is a base type. [#summary-focus] Override virtual or abstract members deliberately, call base when you need the shared body, and prefer composition when the relationship is has-a.
