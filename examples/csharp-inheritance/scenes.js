// C# inheritance, one idea per scene: base, derived, override, abstract,
// polymorphism, then a short recap.

const CODE = `class Animal
{
    public virtual void Speak() =>
        Console.WriteLine("...");
}

class Dog : Animal
{
    public override void Speak() =>
        Console.WriteLine("Woof");
}`;

const ABSTRACT = `abstract class Shape
{
    public abstract double Area();
}

class Circle : Shape
{
    public override double Area() =>
        Math.PI * r * r;
}`;

export default {
  base(s) {
    s.camera([]);
    s.text('C# inheritance', { x: 960, y: 150, size: 54, align: 'center', at: -1 });
    s.box('Animal', {
      id: 'animal',
      x: 960,
      y: 460,
      w: 520,
      h: 180,
      size: 54,
      color: 'blue',
      at: 0.1,
      enter: 'pop',
    });
    s.note('shared members: Name, Speak()', { x: 960, y: 610, at: 'shares' });
    s.text('one base class', { x: 960, y: 820, size: 30, color: 'muted', align: 'center', at: 'base' });
  },

  derived(s) {
    s.camera([]);
    s.text('C# inheritance', { x: 960, y: 150, size: 54, align: 'center', at: -1 });
    s.box('Animal', { id: 'animal', x: 540, y: 470, w: 420, h: 160, size: 46, color: 'blue', at: -1 });
    s.box('Dog : Animal', {
      id: 'dog',
      x: 1380,
      y: 470,
      w: 480,
      h: 160,
      size: 44,
      color: 'green',
      at: 'colon',
      enter: 'pop',
    });
    s.arrow('animal', 'dog', { at: 'colon', label: 'is-a', labelSide: 'above', width: 5, color: 'green' });
  },

  override(s) {
    s.camera([]);
    s.text('virtual and override', { x: 960, y: 120, size: 48, align: 'center', at: -1 });
    s.code(CODE, {
      lang: 'cs',
      title: 'animals.cs',
      x: 960,
      y: 500,
      w: 1120,
      size: 30,
      lineNumbers: true,
      highlight: [3, 10],
      at: '#virtual',
      reveal: 'lines',
    });
    s.note('virtual allows a derived class to replace the body', { x: 960, y: 900, at: 'overridden' });
  },

  abstract(s) {
    s.camera([]);
    s.text('abstract members', { x: 960, y: 120, size: 48, align: 'center', at: -1 });
    s.code(ABSTRACT, {
      lang: 'cs',
      title: 'shapes.cs',
      x: 960,
      y: 500,
      w: 1120,
      size: 30,
      lineNumbers: true,
      highlight: [3],
      at: '#abstract',
      reveal: 'lines',
    });
    s.note('no body in the base; every concrete subclass must implement it', { x: 960, y: 900, at: 'implementation' });
  },

  polymorphism(s) {
    s.camera([]);
    s.text('one reference, many behaviors', { x: 960, y: 120, size: 48, align: 'center', at: -1 });
    s.box('Animal a', { id: 'ref', x: 520, y: 450, w: 360, h: 150, size: 42, color: 'blue', at: 0.1 });
    s.box('new Dog()', { id: 'obj', x: 1400, y: 450, w: 380, h: 150, size: 40, color: 'green', at: 0.3, enter: 'pop' });
    s.arrow('ref', 'obj', { label: 'points to', at: 'point', width: 5, color: 'accent', labelSide: 'above' });
    s.text('a.Speak();  // Woof', { x: 960, y: 710, size: 40, font: 'mono', align: 'center', at: 'call' });
    s.note('the call is dispatched to Dog', { x: 960, y: 820, at: 'derived#2' });
  },

  summary(s) {
    s.camera([]);
    s.text('Remember', { x: 960, y: 180, size: 54, align: 'center', at: -1 });
    s.list(
      [
        { text: 'Use inheritance for an **is-a** relationship.', at: 'inheritance' },
        { text: 'Override only **virtual** or **abstract** members.', at: 'override' },
        { text: 'Prefer composition for **has-a**.', at: 'composition' },
      ],
      { x: 420, y: 330, size: 42, width: 1100, bullet: 'check', bulletColor: 'green', stagger: 0.3 },
    );
  },
};
