import type { Sense } from "./common";

export function renderSenses(senses: Sense[], pronounce: (text: string) => HTMLButtonElement) {
  const list = document.createElement("ol");
  list.className = "senses";
  for (const sense of senses) {
    const item = document.createElement("li");
    const meaning = document.createElement("strong");
    meaning.textContent = sense.meaning;
    item.append(meaning);
    for (const example of sense.examples) {
      const sentence = document.createElement("p");
      const translation = document.createElement("small");
      translation.textContent = example.translation;
      sentence.append(example.text, " ", pronounce(example.text), translation);
      item.append(sentence);
    }
    list.append(item);
  }
  return list;
}
