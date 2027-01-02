/** What the backend calls the kinds of sources, and the reasons why it leaves parts out. */

export const SOURCE_KINDS = {
  web_page: "web page",
  pdf: "PDF",
  google_doc: "Google document",
  word: "Word document",
  slides: "presentation",
  sheet: "spreadsheet",
  picture: "photo",
  recording: "recording",
};

export const DROP_REASONS = {
  rules: "Headers, menus or contents",
  menu: "Menu",
  advert: "Advertising",
  legal: "Legal text",
  references: "References or contents",
  greeting: "Greeting or sponsor",
  not_lesson: "Not about the lesson",
};
