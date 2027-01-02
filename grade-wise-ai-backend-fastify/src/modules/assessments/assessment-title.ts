const COPY_PREFIX = "Clone of ";

export const titleOfCopy = (title: string): string => `${COPY_PREFIX}${title}`;

/** The title without what the app added, which says nothing about the subject. */
export const subjectOfTitle = (title: string): string => {
  const subject = title.trim();
  return subject.startsWith(COPY_PREFIX) ? subjectOfTitle(subject.slice(COPY_PREFIX.length)) : subject;
};
