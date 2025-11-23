import "./globals.css";
import VideoGenerator from "../components/VideoGenerator";

export default function Page() {
  return (
    <main className="container">
      <header className="header">
        <div className="brand">
          <div className="logo" />
          <div className="title">V?deo de Marca Personal</div>
        </div>
        <div className="badge">Hecho para Vercel</div>
      </header>
      <VideoGenerator />
      <div className="footer">
        <span className="small">Este generador funciona 100% en tu navegador.</span>
        <a className="link small" href="https://vercel.com">Desplegado en Vercel</a>
      </div>
    </main>
  );
}
