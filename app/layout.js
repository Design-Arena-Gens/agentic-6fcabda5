export const metadata = {
  title: "V?deo de Marca Personal | Generador",
  description: "Crea tu v?deo de marca personal en minutos",
};

export default function RootLayout({ children }) {
  return (
    <html lang="es">
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
      </head>
      <body>
        {children}
      </body>
    </html>
  );
}
