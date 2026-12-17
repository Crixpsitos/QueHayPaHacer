import { Body, Container, Head, Heading, Hr, Html, Preview, Section, Text } from "@react-email/components"
import { render } from "@react-email/components"

const WINE = "#9B0A26"
const INK = "#27272A"
const MUTED = "#71717A"
const CREAM = "#FFF8E7"

export interface CodeEmailInput { title: string; intro: string; code: string; minutes: number; reference: string; referenceLabel: string }

/** Correo de seguridad con código de un solo uso (firma de contratos). Sin baja: es un mensaje de seguridad, no de avisos. */
function CodeEmail({ a }: { a: CodeEmailInput }) {
  return (
    <Html lang="es-CO">
      <Head />
      <Preview>{`Tu código es ${a.code}. Vale ${a.minutes} minutos.`}</Preview>
      <Body style={{ margin: 0, backgroundColor: "#F3EDEE", fontFamily: "Arial, Helvetica, sans-serif", color: INK }}>
        <Container style={{ maxWidth: 560, margin: "0 auto", padding: "24px 12px" }}>
          <Section style={{ backgroundColor: "#FFFFFF", borderRadius: 20, overflow: "hidden" }}>
            <Section style={{ backgroundColor: WINE, padding: "22px 32px" }}>
              <Text style={{ margin: 0, color: "#FFFFFF", fontWeight: 700, fontSize: 16 }}>Qué Hay Pa Hacer</Text>
            </Section>
            <Section style={{ padding: "30px 32px 8px" }}>
              <Heading as="h1" style={{ margin: "0 0 10px", fontSize: 24, lineHeight: "1.2", color: INK }}>{a.title}</Heading>
              <Text style={{ margin: "0 0 20px", fontSize: 16, lineHeight: "1.55", color: "#3F3F46" }}>{a.intro}</Text>
              <Section style={{ backgroundColor: CREAM, border: "1px solid #F6DDA0", borderRadius: 16, padding: "20px 12px", textAlign: "center" }}>
                <Text style={{ margin: "0 0 6px", fontSize: 13, color: "#7A5200", fontWeight: 600, letterSpacing: "1px" }}>TU CÓDIGO</Text>
                <Text style={{ margin: 0, fontSize: 40, fontWeight: 800, letterSpacing: "10px", color: WINE, fontFamily: "Menlo, Consolas, monospace" }}>{a.code}</Text>
                <Text style={{ margin: "8px 0 0", fontSize: 13, color: "#7A5200" }}>Vale {a.minutes} minutos y sirve una sola vez.</Text>
              </Section>
              <Text style={{ margin: "20px 0 0", fontSize: 14, lineHeight: "1.55", color: "#52525B" }}>{a.referenceLabel}: <b>{a.reference}</b></Text>
              <Text style={{ margin: "14px 0 0", fontSize: 14, lineHeight: "1.55", color: "#52525B" }}>Escríbelo solo en la pantalla de firma de Qué Hay Pa Hacer. Nadie del equipo te lo va a pedir por chat, llamada o correo.</Text>
            </Section>
            <Section style={{ padding: "8px 32px 26px" }}>
              <Hr style={{ borderColor: "#E4E4E7", margin: "16px 0" }} />
              <Text style={{ margin: 0, fontSize: 12, lineHeight: "1.55", color: MUTED }}>Si no pediste este código, ignora este correo: sin el código nadie puede firmar por ti. Si te preocupa, escríbenos desde la sección Soporte.</Text>
              <Text style={{ margin: "8px 0 0", fontSize: 12, color: MUTED }}>Qué Hay Pa Hacer · Ibagué, Tolima</Text>
            </Section>
          </Section>
        </Container>
      </Body>
    </Html>
  )
}

export const renderCodeEmailHtml = (a: CodeEmailInput): Promise<string> => render(<CodeEmail a={a} />)
