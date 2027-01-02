import { describe, expect, it } from "vitest";
import { isBrokenText, repairPages } from "./text-layer.js";

const repair = (text: string) => repairPages([text])[0];
/** Letters as they are printed, from the last to the first, as some PDFs give them. */
const REVERSED_VERSE = "َﻦﯿِﻨِﻣْﺆُّﻣ ﻢُﺘﻨُﻛ نِٕا";
const URDU = "حلال اور حرام میں سمجھ بوجھ حاصل کرو ورنہ تم بدو ہو۔ دل کا روزہ زبان کے روزے سے بہتر ہے، اور زبان کا روزہ پیٹ کے روزے سے بہتر ہے۔";

describe("isBrokenText", () => {
  it("finds the text of a Canva PDF, where most Urdu letters are missing", () => {
    // Page 6 of the book that led to this: "برتن کے احکام".
    expect(isBrokenText("کام\u0000\u0000ے اک \u0000 \u0000 \u0000\u0000\u0000ر\u0000\u0000\u0000\nسام\u0000\u0000\u0000ی ا\u0000\u0000 \u0000 \u0000 \u0000\u0000\u0000ر\u0000")).toBe(true);
  });

  it("finds missing letters whatever stands in their place, or nothing at all", () => {
    expect(isBrokenText("حق\u000e وظ\bم ( س\bوال 1: [ج\b( وات\n:ے]ہ حق\u000e وظ\bم")).toBe(true);
    expect(isBrokenText("The \uFFFD\uFFFD\uFFFD of \uE012\uE013\uE014 is \uFFFD\uFFFD")).toBe(true);
    expect(isBrokenText("(ع) س و ر ا لا ے س ہ ا ر ام ا ر و ا ر ص ا م د ا ے ر ہ ل ا ی د")).toBe(true);
  });

  it.each([
    ["English", "Photosynthesis turns light into sugar. \uF0B7 It needs water. \uF0B7 It needs carbon dioxide, and a green plant to happen in."],
    ["Urdu", URDU],
    ["Arabic with vowel marks", "إِنَّ الْإِنسَانَ لَفِي خُسْرٍ إِلَّا الَّذِينَ آمَنُوا وَعَمِلُوا الصَّالِحَاتِ وَتَوَاصَوْا بِالْحَقِّ وَتَوَاصَوْا بِالصَّبْرِ"],
    ["formulas", "x = 2 y + 3 z\na b c d e f g h i j k l m n o p q r s t u v w x y z"],
    ["nothing", ""],
  ])("accepts %s", (_name, text) => {
    expect(isBrokenText(text)).toBe(false);
    expect(repair(text)?.replaceAll("\uF0B7", "")).toBe(text.replaceAll("\uF0B7", ""));
  });
});

describe("repairPages", () => {
  it("leaves text with missing letters as it is, so that it is found later", () => {
    const text = "ا\u0000\u0000م \u0000\u0000\u0000د \u0000ا\u0000ر";
    expect(repair(text)).toBe(text);
    expect(isBrokenText(repair(text) ?? "")).toBe(true);
  });

  it("turns reversed lines of printed letters into ordinary text", () => {
    expect(repair(REVERSED_VERSE)?.normalize("NFD")).toBe("إِن كُنتُم مُّؤْمِنِینَ".normalize("NFD"));
    expect(repair("ﺖﺳﺮہﻓ")).toBe("فہرست");
  });

  it("turns printed letters that are in the right order into ordinary ones, and nothing more", () => {
    expect(repair("ﻓﮩﺮﺳﺖ ﻣﻀﺎﻣﯿﻦ 12")).toBe("فہرست مضامین 12");
  });

  it("turns reversed lines of ordinary letters round, but not their numbers and Latin words", () => {
    const line = (text: string) => [...text].reverse().join("");
    const page = ["یہ کتاب اچھی ہے", "وہ مدرسے میں ہے", "ان کی باتیں سچی ہیں", "ہمارے ملک میں"].map(line);
    expect(repair([...page, `${line("میں")} 1947 WHO ${line("سن")}`].join("\n"))).toBe(
      "یہ کتاب اچھی ہے\nوہ مدرسے میں ہے\nان کی باتیں سچی ہیں\nہمارے ملک میں\nسن WHO 1947 میں"
    );
  });

  it("joins words whose letters the reader put tabs between", () => {
    const split = "إﻧﻪ \tﻋ\tﺎﻗ \tاﻟﻠ\tﻪ \tﻓﯿ\tک\tﺘﺒ\tﻪ \tﻟ\tﻬ\tﻤ\tﺎ \tﯾ\tﺴ\tﺘ\tﻐ\tﻔ\tﺮ \tو\tﻻ \tد\tﯾﻨ\tﻬ\tﻢ \tﻋ\tﻨ\tﻬ\tﻤ\tﺎ";
    expect(repair(split)?.split(/\s+/)).toEqual(["إنه", "عاق", "الله", "فیکتبه", "لهما", "یستغفر", "ولا", "دینهم", "عنهما"]);
    // The cells of a table are words already.
    expect(repair("نام\tعمر\tشہر")).toBe("نام\tعمر\tشہر");
  });

  it("puts the words of each line in order when all lines start with their full stop", () => {
    const pages = Array.from({ length: 6 }, () => "وعنه علیه السلام قال\n.(2) تعالی الله فیکتبه لهما");
    expect(repairPages(pages)[0]).toBe("قال السلام علیه وعنه\nلهما فیکتبه الله تعالی (2).");
    // One such line is no proof.
    expect(repair(".(2) تعالی الله فیکتبه لهما")).toBe(".(2) تعالی الله فیکتبه لهما");
  });
});
