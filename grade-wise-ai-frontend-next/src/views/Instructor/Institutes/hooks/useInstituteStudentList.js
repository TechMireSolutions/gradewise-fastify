"use client";

import { useState } from "react";
import useDebouncedCallback from "@/hooks/useDebouncedCallback.js";
import { useInstituteStudents } from "@/hooks/useInstitutes.js";
import { addStudents, getPageState, removeStudents, toggleStudent } from "@/utils/studentSelection.js";

const PAGE_SIZE = 25;
const NONE = [];

/** Search, pages and ticks of an institute's students, optionally of one class. */
export default function useInstituteStudentList(instituteId, classId) {
  const [searchText, setSearchText] = useState("");
  const [search, setSearch] = useState("");
  /** The page belongs to one search and class: another one starts at its first page. */
  const [position, setPosition] = useState({ of: "", page: 1 });
  const [selection, setSelection] = useState(() => new Map());

  const listKey = `${classId}|${search}`;
  const page = position.of === listKey ? position.page : 1;
  const query = useInstituteStudents(instituteId, {
    search: search.trim() || undefined,
    classId: classId || undefined,
    page,
    limit: PAGE_SIZE,
  });
  const students = query.data?.students ?? NONE;
  const total = query.data?.total ?? 0;
  const searchLater = useDebouncedCallback(setSearch);

  return {
    query,
    students,
    total,
    page,
    pageSize: PAGE_SIZE,
    setPage: (value) => setPosition({ of: listKey, page: value }),
    searchText,
    isSearching: Boolean(search.trim()),
    changeSearch: (text) => {
      setSearchText(text);
      searchLater.run(text);
    },
    clearSearch: () => {
      searchLater.cancel();
      setSearchText("");
      setSearch("");
    },
    selection,
    pageState: getPageState(selection, students),
    toggle: (student) => setSelection((current) => toggleStudent(current, student)),
    togglePage: (isTicked) => setSelection((current) => (isTicked ? addStudents : removeStudents)(current, students)),
    clearSelection: () => setSelection(new Map()),
  };
}
