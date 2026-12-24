import { useTranslation } from 'react-i18next';

// A page of plain text. `page` is its key under "pages" in the translations.
function TextPage({ page }) {
    const { t } = useTranslation();
    return (
        <article className="mx-auto" style={{ maxWidth: 720 }}>
            <h2 className="text-primary mb-4">{t(`pages.${page}.title`)}</h2>
            {t(`pages.${page}.sections`, { returnObjects: true }).map(({ heading, text }) => (
                <section key={heading} className="mb-4">
                    <h5>{heading}</h5>
                    <p>{text}</p>
                </section>
            ))}
        </article>
    );
}

export default TextPage;
