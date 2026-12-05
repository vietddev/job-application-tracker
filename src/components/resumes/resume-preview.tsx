import type { ResumeContent } from "@/lib/resume/content";

function dates(start: string, end: string) {
  const left = start.trim();
  const right = end.trim();
  if (left && right) return `${left} – ${right}`;
  return left || right;
}

export function ResumePreview({ content }: { content: ResumeContent }) {
  const contact = [
    content.contact.email,
    content.contact.phone,
    content.contact.location,
    content.contact.website,
  ]
    .map((part) => part.trim())
    .filter(Boolean);
  const skills = content.skills.map((skill) => skill.trim()).filter(Boolean);

  return (
    <article className="min-h-[720px] rounded-sm bg-[#fbfaf7] px-8 py-9 text-[#1c1915] shadow-xl ring-1 ring-black/10">
      <h2 className="font-serif text-2xl font-semibold tracking-tight">
        {content.contact.fullName.trim() || "Your name"}
      </h2>
      {contact.length > 0 && (
        <p className="mt-1 text-xs text-[#57534e]">{contact.join("  ·  ")}</p>
      )}

      {content.summary.trim() && (
        <section className="mt-5">
          <h3 className="border-b border-[#1c1915] pb-0.5 text-xs font-bold tracking-wide">Summary</h3>
          <p className="mt-2 text-sm leading-relaxed">{content.summary.trim()}</p>
        </section>
      )}

      {content.experience.some((entry) => entry.title.trim() || entry.company.trim() || entry.bullets.some((bullet) => bullet.text.trim())) && (
        <section className="mt-4">
          <h3 className="border-b border-[#1c1915] pb-0.5 text-xs font-bold tracking-wide">Experience</h3>
          <div className="mt-2 space-y-3">
            {content.experience.map((entry) => (
              <div key={entry.id}>
                <p className="text-sm font-semibold">
                  {[entry.title.trim(), entry.company.trim()].filter(Boolean).join(", ") || "Role"}
                </p>
                <p className="text-xs text-[#57534e]">
                  {[dates(entry.startDate, entry.endDate), entry.location.trim()].filter(Boolean).join("  ·  ")}
                </p>
                <ul className="mt-1 space-y-0.5 text-sm">
                  {entry.bullets
                    .map((bullet) => bullet.text.trim())
                    .filter(Boolean)
                    .map((text, index) => (
                      <li key={`${index}-${text}`} className="pl-3 -indent-3">
                        - {text}
                      </li>
                    ))}
                </ul>
              </div>
            ))}
          </div>
        </section>
      )}

      {content.education.some((entry) => entry.school.trim() || entry.degree.trim()) && (
        <section className="mt-4">
          <h3 className="border-b border-[#1c1915] pb-0.5 text-xs font-bold tracking-wide">Education</h3>
          <div className="mt-2 space-y-2">
            {content.education.map((entry) => (
              <div key={entry.id}>
                <p className="text-sm font-semibold">
                  {[entry.degree.trim(), entry.field.trim()].filter(Boolean).join(", ") || entry.school.trim()}
                </p>
                <p className="text-xs text-[#57534e]">
                  {[entry.school.trim(), dates(entry.startDate, entry.endDate)].filter(Boolean).join("  ·  ")}
                </p>
                {entry.details.trim() && <p className="text-sm">{entry.details.trim()}</p>}
              </div>
            ))}
          </div>
        </section>
      )}

      {content.projects.some((entry) => entry.name.trim()) && (
        <section className="mt-4">
          <h3 className="border-b border-[#1c1915] pb-0.5 text-xs font-bold tracking-wide">Projects</h3>
          <div className="mt-2 space-y-2">
            {content.projects.map((entry) => (
              <div key={entry.id}>
                <p className="text-sm font-semibold">{entry.name.trim()}</p>
                {entry.description.trim() && <p className="text-sm">{entry.description.trim()}</p>}
                <ul className="mt-1 space-y-0.5 text-sm">
                  {entry.bullets
                    .map((bullet) => bullet.text.trim())
                    .filter(Boolean)
                    .map((text, index) => (
                      <li key={`${index}-${text}`} className="pl-3 -indent-3">
                        - {text}
                      </li>
                    ))}
                </ul>
              </div>
            ))}
          </div>
        </section>
      )}

      {skills.length > 0 && (
        <section className="mt-4">
          <h3 className="border-b border-[#1c1915] pb-0.5 text-xs font-bold tracking-wide">Skills</h3>
          <p className="mt-2 text-sm">{skills.join(", ")}</p>
        </section>
      )}

      {!content.summary.trim() && content.experience.length === 0 && skills.length === 0 && (
        <p className="mt-8 text-sm text-[#78716c]">The preview fills in as you add sections.</p>
      )}
    </article>
  );
}
