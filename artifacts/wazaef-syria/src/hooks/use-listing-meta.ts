import { useEffect } from "react";

function setMeta(attribute: "name" | "property", key: string, content: string) {
  let tag = document.head.querySelector<HTMLMetaElement>(`meta[${attribute}="${key}"]`);
  if (!tag) {
    tag = document.createElement("meta");
    tag.setAttribute(attribute, key);
    document.head.appendChild(tag);
  }
  tag.content = content;
}

export function useListingMeta(title: string, description: string, sharePath: string) {
  useEffect(() => {
    const fullTitle = `${title} — وظائف سوريا`;
    const pageUrl = new URL(sharePath, window.location.origin).toString();
    document.title = fullTitle;
    setMeta("name", "description", description);
    setMeta("property", "og:title", fullTitle);
    setMeta("property", "og:description", description);
    setMeta("property", "og:url", pageUrl);
    setMeta("name", "twitter:title", fullTitle);
    setMeta("name", "twitter:description", description);

    return () => {
      document.title = "وظائف سوريا";
      setMeta("name", "description", "منصة الوظائف والباحثين عن عمل في المحافظات السورية.");
      setMeta("property", "og:title", "وظائف سوريا");
      setMeta("property", "og:description", "منصة الوظائف والباحثين عن عمل في المحافظات السورية.");
    };
  }, [title, description, sharePath]);
}
