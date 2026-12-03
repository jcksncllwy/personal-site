// Character pairs. Each round shows "Both your characters…" followed by `hint`.
// `wiki` is an English Wikipedia page title used to fetch a picture; `img` overrides it.
// Source: The Best in Jest, "GUESS THE CHARACTER ep. 4" (youtube.com/watch?v=QoaGedfsoSY)

export const PAIRS = [
  {
    hint: "have a lot of money",
    a: { name: "Smaug", source: "The Hobbit", wiki: "Smaug" },
    b: { name: "Tom Nook", source: "Animal Crossing", wiki: "Tom Nook" },
  },
  {
    hint: "work in the food industry",
    a: { name: "Mr. Krabs", source: "SpongeBob SquarePants", wiki: "Mr. Krabs" },
    b: { name: "Gus Fring", source: "Breaking Bad", wiki: "Gus Fring" },
  },
  {
    hint: "die in their series",
    a: { name: "Dobby", source: "Harry Potter", wiki: "Dobby (Harry Potter)" },
    b: { name: "Goku", source: "Dragon Ball", wiki: "Goku" },
  },
  {
    hint: "don't have any limbs",
    a: { name: "Thomas the Tank Engine", source: "Thomas & Friends", wiki: "Thomas the Tank Engine" },
    b: { name: "Larry the Cucumber", source: "VeggieTales", wiki: "Larry the Cucumber" },
  },
];
