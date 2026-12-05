import { Document, Page, StyleSheet, Text, View } from "@react-pdf/renderer";
import type { ResumeContent } from "@/lib/resume/content";

const styles = StyleSheet.create({
  page: {
    paddingTop: 46,
    paddingBottom: 46,
    paddingHorizontal: 54,
    fontFamily: "Helvetica",
    fontSize: 10.5,
    lineHeight: 1.4,
    color: "#1c1915",
  },
  name: {
    fontFamily: "Helvetica-Bold",
    fontSize: 20,
    marginBottom: 4,
  },
  contact: {
    fontSize: 9.5,
    color: "#44403c",
    marginBottom: 8,
  },
  heading: {
    fontFamily: "Helvetica-Bold",
    fontSize: 11,
    marginTop: 12,
    marginBottom: 8,
    paddingBottom: 2,
    borderBottomWidth: 0.6,
    borderBottomColor: "#1c1915",
  },
  summary: {
    marginBottom: 2,
  },
  role: {
    fontFamily: "Helvetica-Bold",
    fontSize: 11,
  },
  meta: {
    fontSize: 9.5,
    color: "#44403c",
    marginBottom: 2,
  },
  bullet: {
    marginLeft: 8,
    marginBottom: 2,
  },
  block: {
    marginBottom: 6,
  },
});

function dates(start: string, end: string) {
  const left = start.trim();
  const right = end.trim();
  if (left && right) return `${left} – ${right}`;
  return left || right;
}

function contactLine(content: ResumeContent) {
  return [
    content.contact.email,
    content.contact.phone,
    content.contact.location,
    content.contact.website,
  ]
    .map((part) => part.trim())
    .filter(Boolean);
}

export function ResumePdfDocument({ content }: { content: ResumeContent }) {
  const contact = contactLine(content);
  const skills = content.skills.map((skill) => skill.trim()).filter(Boolean);

  return (
    <Document title={content.contact.fullName || "Resume"} author={content.contact.fullName || undefined}>
      <Page size="LETTER" style={styles.page}>
        <Text style={styles.name}>{content.contact.fullName.trim() || "Resume"}</Text>
        {contact.length > 0 && <Text style={styles.contact}>{contact.join("  ·  ")}</Text>}

        {content.summary.trim() && (
          <View>
            <Text style={styles.heading}>Summary</Text>
            <Text style={styles.summary}>{content.summary.trim()}</Text>
          </View>
        )}

        {content.experience.some((entry) => entry.title.trim() || entry.company.trim()) && (
          <View>
            <Text style={styles.heading}>Experience</Text>
            {content.experience.map((entry) => (
              <View key={entry.id} style={styles.block} wrap={false}>
                <Text style={styles.role}>
                  {[entry.title.trim(), entry.company.trim()].filter(Boolean).join(", ")}
                </Text>
                <Text style={styles.meta}>
                  {[dates(entry.startDate, entry.endDate), entry.location.trim()].filter(Boolean).join("  ·  ")}
                </Text>
                {entry.bullets
                  .map((bullet) => bullet.text.trim())
                  .filter(Boolean)
                  .map((text, index) => (
                    <Text key={`${entry.id}-${index}`} style={styles.bullet}>
                      - {text}
                    </Text>
                  ))}
              </View>
            ))}
          </View>
        )}

        {content.education.some((entry) => entry.school.trim() || entry.degree.trim()) && (
          <View>
            <Text style={styles.heading}>Education</Text>
            {content.education.map((entry) => (
              <View key={entry.id} style={styles.block}>
                <Text style={styles.role}>
                  {[entry.degree.trim(), entry.field.trim()].filter(Boolean).join(", ") || entry.school.trim()}
                </Text>
                <Text style={styles.meta}>
                  {[entry.school.trim(), dates(entry.startDate, entry.endDate)].filter(Boolean).join("  ·  ")}
                </Text>
                {entry.details.trim() && <Text>{entry.details.trim()}</Text>}
              </View>
            ))}
          </View>
        )}

        {content.projects.some((entry) => entry.name.trim()) && (
          <View>
            <Text style={styles.heading}>Projects</Text>
            {content.projects.map((entry) => (
              <View key={entry.id} style={styles.block}>
                <Text style={styles.role}>{entry.name.trim()}</Text>
                {entry.description.trim() && <Text style={styles.summary}>{entry.description.trim()}</Text>}
                {entry.bullets
                  .map((bullet) => bullet.text.trim())
                  .filter(Boolean)
                  .map((text, index) => (
                    <Text key={`${entry.id}-${index}`} style={styles.bullet}>
                      - {text}
                    </Text>
                  ))}
              </View>
            ))}
          </View>
        )}

        {skills.length > 0 && (
          <View>
            <Text style={styles.heading}>Skills</Text>
            <Text>{skills.join(", ")}</Text>
          </View>
        )}
      </Page>
    </Document>
  );
}
