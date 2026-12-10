// sastrawijs menyertakan tipe, tetapi tidak mendaftarkannya pada "exports" paketnya.
declare module "sastrawijs" {
  export class Stemmer {
    stem(word: string): string;
  }
  export class Tokenizer {
    tokenize(sentence: string): string[];
  }
}
