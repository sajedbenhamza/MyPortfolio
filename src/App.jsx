import { Fragment, useEffect, useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import {
  ArrowRight,
  ArrowUpRight,
  ExternalLink,
  Sparkles,
} from 'lucide-react'
import content from './content.json'
import './App.css'

const revealUp = {
  initial: { opacity: 0, y: 36 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, amount: 0.2 },
  transition: { duration: 0.6, ease: 'easeOut' },
}

const pad = (index) => String(index + 1).padStart(2, '0')

const isExternal = (href = '') => href.startsWith('http')

function SmartLink({ href, children }) {
  return (
    <a
      href={href}
      target={isExternal(href) ? '_blank' : undefined}
      rel={isExternal(href) ? 'noreferrer' : undefined}
    >
      {children}
    </a>
  )
}

function ProjectCard({ project, number, onCursor }) {
  return (
    <motion.article
      className={`project-card ${project.style || 'compact'}`}
      initial={{ opacity: 0, y: 40 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.2 }}
      transition={{ duration: 0.6, ease: 'easeOut' }}
      whileHover={{ x: 8, y: -8 }}
      onMouseEnter={() => onCursor('VIEW')}
      onMouseLeave={() => onCursor('')}
      onMouseMove={(event) => {
        onCursor('VIEW', event.clientX, event.clientY)
      }}
    >
      <div className="project-topline">
        <span className="project-number">{number}</span>
        <span className="project-label">{project.category}</span>
      </div>

      <div className="project-body">
        <div className="project-visual" aria-hidden="true">
          {project.image && <img src={project.image} alt="" />}
          <div className="visual-grid" />
          <div className="visual-slab" />
        </div>

        <div className="project-copy">
          <h3>{project.title}</h3>
          <p>{project.description}</p>
        </div>
      </div>

      {project.stack?.length > 0 && (
        <div className="project-tags" aria-label="Technology stack">
          {project.stack.map((item, index) => (
            <span key={`${item}-${index}`}>{item}</span>
          ))}
        </div>
      )}

      {(project.github || project.demo) && (
        <div className="project-actions">
          {project.github && (
            <a href={project.github} target="_blank" rel="noreferrer">
              <ExternalLink size={18} /> GITHUB
            </a>
          )}
          {project.demo && (
            <a href={project.demo} target="_blank" rel="noreferrer">
              LIVE DEMO <ArrowUpRight size={18} />
            </a>
          )}
        </div>
      )}
    </motion.article>
  )
}

function useTheme(theme) {
  useEffect(() => {
    const root = document.documentElement
    Object.entries(theme).forEach(([key, value]) => {
      root.style.setProperty(`--${key}`, value)
    })
  }, [theme])
}

function App() {
  const { site, theme, nav, hero, about, skills, projects, experience, credentials, contact, footer } = content
  const reducedMotion = useReducedMotion()
  const [cursor, setCursor] = useState({ visible: false, label: '', x: 0, y: 0 })

  useTheme(theme)

  useEffect(() => {
    document.title = site.pageTitle
  }, [site.pageTitle])

  useEffect(() => {
    if (reducedMotion) {
      return undefined
    }

    const handlePointerMove = (event) => {
      setCursor((current) => ({ ...current, x: event.clientX, y: event.clientY }))
    }

    const handlePointerLeave = () => {
      setCursor((current) => ({ ...current, visible: false, label: '' }))
    }

    window.addEventListener('pointermove', handlePointerMove)
    window.addEventListener('pointerleave', handlePointerLeave)

    return () => {
      window.removeEventListener('pointermove', handlePointerMove)
      window.removeEventListener('pointerleave', handlePointerLeave)
    }
  }, [reducedMotion])

  const setCursorState = (label, x = cursor.x, y = cursor.y) => {
    if (reducedMotion) {
      return
    }

    if (!label) {
      setCursor({ visible: false, label: '', x, y })
      return
    }

    setCursor({ visible: true, label, x, y })
  }

  return (
    <div className="portfolio-shell">
      {!reducedMotion && (
        <div
          className={`cursor-indicator ${cursor.visible ? 'visible' : ''}`}
          style={{ transform: `translate(${cursor.x}px, ${cursor.y}px)` }}
          aria-hidden="true"
        >
          {cursor.label}
        </div>
      )}

      <header className="topbar" id="top">
        <div className="brand-block">
          <span>{site.brandName}</span>
          <span className="brand-sub">{site.brandSubtitle}</span>
        </div>

        <nav className="main-nav" aria-label="Main navigation">
          {nav.items.map((item, index) => (
            <a key={`${item.target}-${index}`} href={`#${item.target}`}>
              {item.label}
            </a>
          ))}
        </nav>

        {site.showStatus && (
          <div className="status-pill">
            <span className="status-dot" aria-hidden="true" />
            {site.statusText}
          </div>
        )}
      </header>

      <main>
        <motion.section className="hero" id="work" {...revealUp}>
          <div className="hero-name" aria-label={hero.nameLines.join(' ')}>
            {hero.nameLines.map((line, index) => (
              <span key={`${line}-${index}`}>{line}</span>
            ))}
          </div>

          <div className="hero-aside">
            <div className="hero-details">
              <p className="eyebrow">{hero.role}</p>
              <p className="eyebrow accent">{hero.focus}</p>
            </div>

            <p className="hero-intro">{hero.intro}</p>
          </div>

          <div className="hero-bottom">
            {hero.bottomLine.map((item, index) => (
              <Fragment key={`${item}-${index}`}>
                {index > 0 && <span className="divider" />}
                <span>{item}</span>
              </Fragment>
            ))}
          </div>
        </motion.section>

        {about.visible && (
          <motion.section className="about" id="about" {...revealUp}>
            <div className="section-kicker">
              <span className="kicker-label">{about.title}</span>
            </div>

            <div className="about-content">
              <p>{about.text}</p>
            </div>

            <div className="portrait-panel" aria-label="Portrait and mood panel">
              {about.portrait && (
                <img
                  src={about.portrait}
                  alt={about.portraitAlt}
                  className={about.portraitBlackAndWhite ? 'grayscale' : undefined}
                />
              )}
              <div className="portrait-notes">
                {about.portraitWords.map((word, index) => (
                  <span key={`${word}-${index}`}>{word}</span>
                ))}
              </div>
            </div>

            <div className="about-grid" aria-label="Core focus areas">
              {about.focusAreas.map((label, index) => (
                <div className="focus-block" key={`${label}-${index}`}>
                  <span>{pad(index)}</span>
                  <strong>{label}</strong>
                </div>
              ))}
            </div>
          </motion.section>
        )}

        {skills.visible && (
          <motion.section className="skills" id="skills" {...revealUp}>
            <div className="section-header">
              <p className="eyebrow">{skills.title}</p>
            </div>

            <div className="skill-list" aria-label="Technology stack list">
              {skills.items.map((skill, index) => (
                <motion.div
                  key={`${skill}-${index}`}
                  className="skill-row"
                  whileHover={{ x: 10, backgroundColor: theme.ink, color: theme.paper }}
                  transition={{ duration: 0.2 }}
                  onMouseEnter={() => setCursorState('OPEN')}
                  onMouseLeave={() => setCursorState('')}
                >
                  <span>{pad(index)} —</span>
                  <strong>{skill}</strong>
                  <ArrowUpRight size={18} aria-hidden="true" />
                </motion.div>
              ))}
            </div>
          </motion.section>
        )}

        {projects.visible && (
          <motion.section className="projects" id="projects" {...revealUp}>
            <div className="section-header split-header">
              <p className="eyebrow">{projects.title}</p>
              <div className="header-mark">
                <Sparkles size={18} />
              </div>
            </div>

            <div className="projects-list">
              {projects.items.map((project, index) => (
                <ProjectCard
                  key={`${project.title}-${index}`}
                  project={project}
                  number={pad(index)}
                  onCursor={setCursorState}
                />
              ))}
            </div>
          </motion.section>
        )}

        {experience.visible && (
          <motion.section className="experience" id="experience" {...revealUp}>
            <div className="section-header">
              <p className="eyebrow">{experience.title}</p>
            </div>

            <div className="timeline" aria-label="Career timeline">
              {experience.items.map((entry, index) => (
                <div className="timeline-row" key={`${entry.year}-${entry.role}-${index}`}>
                  <div className="timeline-year">{entry.year}</div>
                  <div className="timeline-role-wrap">
                    <div className="timeline-role">{entry.role}</div>
                    <p>{entry.details}</p>
                  </div>
                </div>
              ))}
            </div>
          </motion.section>
        )}

        {credentials.visible && (
          <motion.section className="education" id="credentials" {...revealUp}>
            <div className="section-header">
              <p className="eyebrow">{credentials.title}</p>
            </div>

            <div className="credential-board">
              <div className="credential-main">
                <div className="institution-tag">{credentials.mainInstitution}</div>
                <div className="degree">{credentials.mainDegree}</div>
              </div>

              <div className="credential-list">
                {credentials.items.map((item, index) => (
                  <div className="credential-item" key={`${item.label}-${index}`}>
                    <span>{item.label}</span>
                    <strong>{item.value}</strong>
                  </div>
                ))}
              </div>
            </div>
          </motion.section>
        )}

        {contact.visible && (
          <motion.section className="contact" id="contact" {...revealUp}>
            <div className="contact-copy">
              <h2>{contact.heading}</h2>
              <div className="contact-links">
                {contact.links.map((item, index) => (
                  <SmartLink key={`${item.label}-${index}`} href={item.href}>
                    {item.label}
                  </SmartLink>
                ))}
              </div>
            </div>

            <form className="contact-form" onSubmit={(event) => event.preventDefault()}>
              <label>
                {contact.form.nameLabel}
                <input type="text" name="name" aria-label="Name" placeholder={contact.form.namePlaceholder} />
              </label>
              <label>
                {contact.form.emailLabel}
                <input type="email" name="email" aria-label="Email" placeholder={contact.form.emailPlaceholder} />
              </label>
              <label>
                {contact.form.messageLabel}
                <textarea name="message" aria-label="Message" placeholder={contact.form.messagePlaceholder} rows="5" />
              </label>
              <button type="submit">
                {contact.form.buttonText} <ArrowRight size={18} />
              </button>
            </form>
          </motion.section>
        )}
      </main>

      <footer className="footer">
        <div className="footer-top">
          <div>
            <span>{footer.name}</span>
            <span>{footer.role}</span>
          </div>
          <div className="footer-meta">
            <span>{footer.year}</span>
            <span>{footer.location}</span>
          </div>
        </div>

        <div className="footer-links">
          {footer.links.map((item, index) => (
            <SmartLink key={`${item.label}-${index}`} href={item.href}>
              {item.label}
            </SmartLink>
          ))}
        </div>

        <div className="footer-note">{footer.note}</div>
      </footer>
    </div>
  )
}

export default App
