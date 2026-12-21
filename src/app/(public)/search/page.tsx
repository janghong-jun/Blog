import { SearchPageClient } from "@/components/blog/SearchPageClient";

export const metadata = { title: "검색" };

export default function SearchPage() {
  return (
    <div>
      <h1>검색</h1>
      <SearchPageClient />
    </div>
  );
}