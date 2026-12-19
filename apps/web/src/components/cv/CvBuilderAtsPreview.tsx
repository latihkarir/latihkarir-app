"use client";

import { getSectionHeadingLabel } from "@lamarin/ai/cv-builder-client";
import type { CvBuilderDocument, CvBuilderSectionKey } from "@lamarin/db";
import { type CSSProperties, useEffect, useRef, useState } from "react";
import { cn } from "@/components/ui/cn";

export interface CvBuilderAtsPreviewProps {
  document: CvBuilderDocument;
  onHighlightUnverified?: () => void;
  className?: string;
}

const A4_WIDTH_PT = 595.28;
const A4_HEIGHT_PT = 841.89;
const PT_TO_PX = 96 / 72;
const A4_WIDTH_PX = A4_WIDTH_PT * PT_TO_PX; // ~793.7px
const A4_HEIGHT_PX = A4_HEIGHT_PT * PT_TO_PX; // ~1122.5px

const PLACEHOLDER_TOKEN_REGEX = /(\[(?:isi\s+angka[^\]]*|fill\s+in\s+metric[^\]]*|X%)\])/gi;

function renderBulletTextWithHighlight(
  text: string,
  highlightPlaceholder: boolean,
  onHighlightClick?: () => void,
) {
  if (!highlightPlaceholder || !PLACEHOLDER_TOKEN_REGEX.test(text)) {
    return <span>{text}</span>;
  }

  PLACEHOLDER_TOKEN_REGEX.lastIndex = 0;
  const parts = text.split(PLACEHOLDER_TOKEN_REGEX);
  let charOffset = 0;

  return (
    <span>
      {parts.map((part) => {
        const offsetKey = charOffset;
        charOffset += part.length;
        if (!part) {
          return null;
        }
        PLACEHOLDER_TOKEN_REGEX.lastIndex = 0;
        if (PLACEHOLDER_TOKEN_REGEX.test(part)) {
          return (
            <button
              key={`ph-${offsetKey}-${part}`}
              type="button"
              onClick={onHighlightClick}
              title="Klik untuk mengisi atau menghapus angka ini di editor"
              className="mx-0.5 inline-block cursor-pointer rounded bg-accent-gap-soft px-1 py-0.5 font-semibold text-accent-gap underline decoration-dashed hover:bg-accent-gap-border"
            >
              {part}
            </button>
          );
        }
        return <span key={`tx-${offsetKey}`}>{part}</span>;
      })}
    </span>
  );
}

export function CvBuilderAtsPreview({
  document: doc,
  onHighlightUnverified,
  className,
}: CvBuilderAtsPreviewProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const paperRef = useRef<HTMLDivElement | null>(null);
  const [scale, setScale] = useState<number>(1);
  const [paperHeightPx, setPaperHeightPx] = useState<number | null>(null);

  useEffect(() => {
    const containerEl = containerRef.current;
    const paperEl = paperRef.current;
    if (!containerEl || !paperEl) {
      return;
    }

    const updateMetrics = () => {
      const availableWidth = containerEl.clientWidth;
      if (availableWidth > 0) {
        setScale(Math.min(1, availableWidth / A4_WIDTH_PX));
      }
      const nextHeight = paperEl.scrollHeight;
      if (nextHeight > 0) {
        setPaperHeightPx(nextHeight);
      }
    };

    updateMetrics();

    if (typeof ResizeObserver === "undefined") {
      window.addEventListener("resize", updateMetrics);
      return () => window.removeEventListener("resize", updateMetrics);
    }

    const observer = new ResizeObserver(updateMetrics);
    observer.observe(containerEl);
    observer.observe(paperEl);
    return () => observer.disconnect();
  }, []);

  const isCompact = doc.density === "compact";
  const isClassic = doc.templateKey === "classic-ats";
  const isModern = doc.templateKey === "modern-minimal";

  // Exact pt metrics synced 1:1 with packages/ai/src/cv/builder-pdf.ts
  const marginPt = isCompact ? 38 : 46;
  const bodySizePt = isCompact ? 9.2 : 10;
  const lineMult = isCompact ? 1.26 : 1.34;
  const nameSizePt = isModern ? (isCompact ? 16 : 17.5) : isCompact ? 15.5 : 17;
  const contactSizePt = isCompact ? 8.6 : 9;
  const roleSizePt = contactSizePt + 0.8;
  const headingSizePt = isCompact ? 9.8 : 10.5;
  const subheadingSizePt = isCompact ? 9.5 : 10.2;
  const sectionGapPt = isCompact ? 9 : isModern ? 13 : 12;
  const entryGapPt = isCompact ? (isModern ? 6 : 5.5) : isModern ? 8.5 : 8;
  const bulletGapPt = isCompact ? 2 : isModern ? 3 : 2.5;

  const inkColor = "#141414";
  const mutedColor = "#475569";
  const accentColor = isModern ? "#C50000" : "#141414";
  const ruleColor = isModern ? "#C50000" : "#334054";
  const ruleWidthPt = isModern ? 1 : 0.75;

  const contactItems = [
    doc.identity.city.trim(),
    doc.identity.phone.trim(),
    doc.identity.email.trim(),
    doc.identity.linkedinUrl?.trim() ?? "",
    doc.identity.portfolioUrl?.trim() ?? "",
  ].filter(Boolean);

  const headingStyle: CSSProperties = {
    fontSize: `${headingSizePt}pt`,
    lineHeight: lineMult,
    fontWeight: 700,
    textTransform: "uppercase",
    letterSpacing: "0.02em",
    color: accentColor,
    borderBottom: `${ruleWidthPt}pt solid ${ruleColor}`,
    paddingBottom: "3pt",
    marginBottom: "6pt",
  };

  const bodyStyle: CSSProperties = {
    fontSize: `${bodySizePt}pt`,
    lineHeight: lineMult,
    color: inkColor,
  };

  const renderBulletList = (
    bullets: ReadonlyArray<{
      id: string;
      text: string;
      provenance: "user" | "ai_grounded" | "ai_needs_review";
      verifiedByUser: boolean;
    }>,
  ) => (
    <div style={{ marginTop: `${bulletGapPt}pt` }}>
      {bullets.map((b, idx) => (
        <div
          key={b.id}
          style={{
            display: "flex",
            alignItems: "flex-start",
            paddingLeft: "6pt",
            marginTop: idx > 0 ? `${bulletGapPt}pt` : 0,
            ...bodyStyle,
          }}
        >
          <span aria-hidden="true" style={{ flexShrink: 0, whiteSpace: "pre" }}>
            {"•  "}
          </span>
          <span style={{ minWidth: 0, flex: 1, overflowWrap: "anywhere" }}>
            {renderBulletTextWithHighlight(
              b.text,
              b.provenance === "ai_needs_review" && !b.verifiedByUser,
              onHighlightUnverified,
            )}
          </span>
        </div>
      ))}
    </div>
  );

  const renderSection = (sectionKey: CvBuilderSectionKey) => {
    const headingLabel = getSectionHeadingLabel(sectionKey, doc.language);

    if (sectionKey === "summary") {
      if (!doc.summary.visible || !doc.summary.text.trim()) {
        return null;
      }
      return (
        <section key="summary" style={{ marginTop: `${sectionGapPt}pt` }}>
          <h3 style={headingStyle}>{headingLabel}</h3>
          <p style={{ ...bodyStyle, overflowWrap: "anywhere" }}>{doc.summary.text}</p>
        </section>
      );
    }

    if (sectionKey === "experience") {
      const populated = doc.experiences.filter(
        (e) => e.role.trim() || e.company.trim() || e.bullets.length > 0 || e.rawNotes.trim(),
      );
      if (populated.length === 0) {
        return null;
      }

      return (
        <section key="experience" style={{ marginTop: `${sectionGapPt}pt` }}>
          <h3 style={headingStyle}>{headingLabel}</h3>
          <div>
            {populated.map((exp, idx) => {
              const period = [
                exp.startDate.trim(),
                exp.isCurrent
                  ? doc.language === "en"
                    ? "Present"
                    : "Sekarang"
                  : exp.endDate.trim(),
              ]
                .filter(Boolean)
                .join(" – ");

              const companyLine = [exp.company.trim(), exp.location?.trim() ?? ""]
                .filter(Boolean)
                .join(" — ");

              const displayBullets =
                exp.bullets.length > 0
                  ? exp.bullets
                  : exp.rawNotes.trim()
                    ? [
                        {
                          id: `${exp.id}_raw`,
                          text: exp.rawNotes.trim(),
                          provenance: "user" as const,
                          verifiedByUser: true,
                        },
                      ]
                    : [];

              return (
                <div key={exp.id} style={{ marginTop: idx > 0 ? `${entryGapPt}pt` : 0 }}>
                  <div
                    style={{
                      display: "flex",
                      alignItems: "baseline",
                      justifyContent: "space-between",
                      gap: "12pt",
                    }}
                  >
                    <p
                      style={{
                        fontSize: `${subheadingSizePt}pt`,
                        lineHeight: lineMult,
                        fontWeight: 700,
                        color: inkColor,
                      }}
                    >
                      {exp.role.trim() || exp.company.trim()}
                    </p>
                    {period ? (
                      <span
                        style={{
                          flexShrink: 0,
                          fontSize: `${subheadingSizePt - 0.5}pt`,
                          lineHeight: lineMult,
                          color: mutedColor,
                        }}
                      >
                        {period}
                      </span>
                    ) : null}
                  </div>
                  {companyLine ? (
                    <p
                      style={{
                        fontSize: `${bodySizePt - 0.3}pt`,
                        lineHeight: lineMult,
                        fontStyle: "italic",
                        color: mutedColor,
                      }}
                    >
                      {companyLine}
                    </p>
                  ) : null}
                  {displayBullets.length > 0 ? renderBulletList(displayBullets) : null}
                </div>
              );
            })}
          </div>
        </section>
      );
    }

    if (sectionKey === "projects") {
      const populated = doc.projects.filter(
        (p) => p.name.trim() || p.bullets.length > 0 || p.rawNotes.trim(),
      );
      if (populated.length === 0) {
        return null;
      }

      return (
        <section key="projects" style={{ marginTop: `${sectionGapPt}pt` }}>
          <h3 style={headingStyle}>{headingLabel}</h3>
          <div>
            {populated.map((proj, idx) => {
              const titleLeft = [proj.name.trim(), proj.role?.trim() ?? ""]
                .filter(Boolean)
                .join(" — ");
              const displayBullets =
                proj.bullets.length > 0
                  ? proj.bullets
                  : proj.rawNotes.trim()
                    ? [
                        {
                          id: `${proj.id}_raw`,
                          text: proj.rawNotes.trim(),
                          provenance: "user" as const,
                          verifiedByUser: true,
                        },
                      ]
                    : [];

              return (
                <div key={proj.id} style={{ marginTop: idx > 0 ? `${entryGapPt}pt` : 0 }}>
                  <div
                    style={{
                      display: "flex",
                      alignItems: "baseline",
                      justifyContent: "space-between",
                      gap: "12pt",
                    }}
                  >
                    <p
                      style={{
                        fontSize: `${subheadingSizePt}pt`,
                        lineHeight: lineMult,
                        fontWeight: 700,
                        color: inkColor,
                      }}
                    >
                      {titleLeft}
                    </p>
                    {proj.period?.trim() ? (
                      <span
                        style={{
                          flexShrink: 0,
                          fontSize: `${subheadingSizePt - 0.5}pt`,
                          lineHeight: lineMult,
                          color: mutedColor,
                        }}
                      >
                        {proj.period.trim()}
                      </span>
                    ) : null}
                  </div>
                  {proj.url?.trim() ? (
                    <p
                      style={{
                        fontSize: `${bodySizePt - 0.5}pt`,
                        lineHeight: lineMult,
                        fontStyle: "italic",
                        color: mutedColor,
                        overflowWrap: "anywhere",
                      }}
                    >
                      {proj.url.trim()}
                    </p>
                  ) : null}
                  {displayBullets.length > 0 ? renderBulletList(displayBullets) : null}
                </div>
              );
            })}
          </div>
        </section>
      );
    }

    if (sectionKey === "education") {
      const populated = doc.educations.filter((e) => e.institution.trim() || e.degreeMajor.trim());
      if (populated.length === 0) {
        return null;
      }

      return (
        <section key="education" style={{ marginTop: `${sectionGapPt}pt` }}>
          <h3 style={headingStyle}>{headingLabel}</h3>
          <div>
            {populated.map((edu, idx) => {
              const years = [edu.startYear?.trim() ?? "", edu.endYear?.trim() ?? ""]
                .filter(Boolean)
                .join(" – ");
              const degreeLine = [
                edu.degreeMajor.trim(),
                edu.showGpa && edu.gpa?.trim()
                  ? `${doc.language === "en" ? "GPA" : "IPK"}: ${edu.gpa.trim()}`
                  : "",
              ]
                .filter(Boolean)
                .join("  |  ");

              return (
                <div
                  key={edu.id}
                  style={{ marginTop: idx > 0 ? `${Math.max(3, entryGapPt - 1)}pt` : 0 }}
                >
                  <div
                    style={{
                      display: "flex",
                      alignItems: "baseline",
                      justifyContent: "space-between",
                      gap: "12pt",
                    }}
                  >
                    <p
                      style={{
                        fontSize: `${subheadingSizePt}pt`,
                        lineHeight: lineMult,
                        fontWeight: 700,
                        color: inkColor,
                      }}
                    >
                      {edu.institution.trim()}
                    </p>
                    {years ? (
                      <span
                        style={{
                          flexShrink: 0,
                          fontSize: `${subheadingSizePt - 0.5}pt`,
                          lineHeight: lineMult,
                          color: mutedColor,
                        }}
                      >
                        {years}
                      </span>
                    ) : null}
                  </div>
                  {degreeLine ? <p style={bodyStyle}>{degreeLine}</p> : null}
                  {edu.achievements?.trim() ? (
                    <div
                      style={{
                        display: "flex",
                        alignItems: "flex-start",
                        paddingLeft: "6pt",
                        marginTop: `${bulletGapPt}pt`,
                        fontSize: `${bodySizePt - 0.3}pt`,
                        lineHeight: lineMult,
                        color: mutedColor,
                      }}
                    >
                      <span aria-hidden="true" style={{ flexShrink: 0, whiteSpace: "pre" }}>
                        {"•  "}
                      </span>
                      <span style={{ minWidth: 0, flex: 1, overflowWrap: "anywhere" }}>
                        {edu.achievements.trim()}
                      </span>
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        </section>
      );
    }

    if (sectionKey === "skills") {
      const groups: Array<{ label: string; items: string[] }> = [];
      if (doc.skills.technical.length > 0) {
        groups.push({
          label: doc.language === "en" ? "Technical Skills" : "Keahlian Teknis",
          items: doc.skills.technical,
        });
      }
      if (doc.skills.tools.length > 0) {
        groups.push({
          label: doc.language === "en" ? "Tools & Platforms" : "Alat & Platform",
          items: doc.skills.tools,
        });
      }
      if (doc.skills.softOrDomain.length > 0) {
        groups.push({
          label: doc.language === "en" ? "Domain Competencies" : "Kompetensi Bidang",
          items: doc.skills.softOrDomain,
        });
      }
      if (doc.skills.languages.length > 0) {
        groups.push({
          label: doc.language === "en" ? "Languages" : "Bahasa",
          items: doc.skills.languages,
        });
      }
      if (groups.length === 0) {
        return null;
      }

      return (
        <section key="skills" style={{ marginTop: `${sectionGapPt}pt` }}>
          <h3 style={headingStyle}>{headingLabel}</h3>
          <div>
            {groups.map((group, idx) => (
              <p
                key={group.label}
                style={{
                  ...bodyStyle,
                  marginTop: idx > 0 ? `${bulletGapPt}pt` : 0,
                  overflowWrap: "anywhere",
                }}
              >
                {group.label}: {group.items.join(", ")}
              </p>
            ))}
          </div>
        </section>
      );
    }

    if (sectionKey === "certifications") {
      const populated = doc.certifications.filter((c) => c.name.trim());
      if (populated.length === 0) {
        return null;
      }
      return (
        <section key="certifications" style={{ marginTop: `${sectionGapPt}pt` }}>
          <h3 style={headingStyle}>{headingLabel}</h3>
          <div>
            {populated.map((cert, idx) => {
              const line = [cert.name.trim(), cert.issuer?.trim() ?? "", cert.year?.trim() ?? ""]
                .filter(Boolean)
                .join(" — ");
              return (
                <div
                  key={cert.id}
                  style={{
                    display: "flex",
                    alignItems: "flex-start",
                    paddingLeft: "6pt",
                    marginTop: idx > 0 ? `${bulletGapPt}pt` : 0,
                    ...bodyStyle,
                  }}
                >
                  <span aria-hidden="true" style={{ flexShrink: 0, whiteSpace: "pre" }}>
                    {"•  "}
                  </span>
                  <span style={{ minWidth: 0, flex: 1, overflowWrap: "anywhere" }}>{line}</span>
                </div>
              );
            })}
          </div>
        </section>
      );
    }

    return null;
  };

  const showPageBreakIndicator = paperHeightPx !== null && paperHeightPx > A4_HEIGHT_PX + 12;

  return (
    <div ref={containerRef} className={cn("w-full overflow-hidden", className)}>
      <div
        className="relative mx-auto"
        style={{
          width: scale < 1 ? "100%" : `${A4_WIDTH_PT}pt`,
          maxWidth: `${A4_WIDTH_PT}pt`,
          height: paperHeightPx && scale < 1 ? `${Math.ceil(paperHeightPx * scale)}px` : undefined,
        }}
      >
        <div
          ref={paperRef}
          data-testid="cv-builder-ats-sheet"
          data-cv-a4-paper="true"
          className="relative rounded-[10px] border border-[#D4D7DD] bg-white shadow-[0_6px_22px_rgba(20,20,20,0.08)]"
          style={{
            width: `${A4_WIDTH_PT}pt`,
            minHeight: `${A4_HEIGHT_PT}pt`,
            padding: `${marginPt}pt`,
            fontFamily: '"Liberation Sans", Arial, Helvetica, sans-serif',
            color: inkColor,
            transform: scale < 1 ? `scale(${scale})` : undefined,
            transformOrigin: "top left",
          }}
        >
          {/* Document Header */}
          <header style={{ textAlign: isClassic ? "center" : "left" }}>
            <h2
              style={{
                fontSize: `${nameSizePt}pt`,
                lineHeight: lineMult,
                fontWeight: 700,
                color: inkColor,
                overflowWrap: "anywhere",
              }}
            >
              {doc.identity.fullName.trim() || "Nama Lengkap Kandidat"}
            </h2>
            {doc.targetRole?.trim() ? (
              <p
                style={{
                  fontSize: `${roleSizePt}pt`,
                  lineHeight: lineMult,
                  fontWeight: 700,
                  color: accentColor,
                }}
              >
                {doc.targetRole.trim()}
              </p>
            ) : null}
            {contactItems.length > 0 ? (
              <p
                style={{
                  fontSize: `${contactSizePt}pt`,
                  lineHeight: lineMult,
                  color: mutedColor,
                  overflowWrap: "anywhere",
                }}
              >
                {contactItems.join("  |  ")}
              </p>
            ) : (
              <p
                style={{
                  fontSize: `${contactSizePt}pt`,
                  lineHeight: lineMult,
                  fontStyle: "italic",
                  color: "#78787E",
                }}
              >
                Kota | No. HP | Email aktif
              </p>
            )}
          </header>

          {/* Sections rendered strictly in 1-column order */}
          {doc.sectionOrder.map((key) => renderSection(key))}

          {/* Visual Page 1 A4 Boundary Guide (matches 841.89pt PDF page break) */}
          {showPageBreakIndicator ? (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute right-0 left-0 flex items-center justify-center border-t border-dashed border-crimson/55"
              style={{ top: `${A4_HEIGHT_PT}pt` }}
            >
              <span className="-translate-y-1/2 rounded-full border border-crimson-border bg-crimson-soft px-2.5 py-0.5 text-[10px] font-bold text-crimson">
                Batas Halaman 1 (A4 &middot; 297 mm)
              </span>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
