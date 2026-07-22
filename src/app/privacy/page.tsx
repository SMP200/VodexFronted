export default function PrivacyPage() {
  return (
    <div className="max-w-4xl mx-auto px-4 py-12 text-gray-300">
      <h1 className="text-4xl font-bold text-foreground mb-8">Política de Privacidad</h1>

      <div className="space-y-8">
        <section>
          <h2 className="text-2xl font-semibold text-white mb-4">1. Información General</h2>
          <p className="mb-4">
            De acuerdo con el Reglamento General de Protección de Datos (RGPD) y la Ley Orgánica 3/2018 de Protección de Datos Personales y garantía de los derechos digitales, te informamos sobre cómo recopilamos, utilizamos y protegemos tu información.
          </p>
        </section>

        <section>
          <h2 className="text-2xl font-semibold text-white mb-4">2. Recopilación y Uso de Datos</h2>
          <p className="mb-4">
            Recopilamos la siguiente información cuando te registras y utilizas nuestra plataforma:
          </p>
          <ul className="list-disc pl-6 mb-4 space-y-2">
            <li><strong>Datos de cuenta:</strong> Correo electrónico, nombre de usuario y foto de perfil proporcionados mediante autenticación (Supabase).</li>
            <li><strong>Contenido subido:</strong> Archivos de vídeo o audio que subes voluntariamente a la plataforma.</li>
            <li><strong>Datos de interacción:</strong> Historial de visualizaciones, "me gusta" y listas de reproducción.</li>
          </ul>
        </section>

        <section>
          <h2 className="text-2xl font-semibold text-white mb-4">3. Almacenamiento y Terceros</h2>
          <p className="mb-4 text-red-300 bg-red-900/20 p-4 rounded-xl border border-red-500/20">
            <strong>AVISO IMPORTANTE DE ALOJAMIENTO:</strong> Al subir un vídeo o audio, aceptas explícitamente que estos archivos pueden ser almacenados, procesados y servidos a través de la infraestructura de servicios de terceros (como Telegram).
          </p>
          <p className="mb-4">
            Utilizamos servicios de terceros para el almacenamiento de medios con el fin de proporcionar un servicio de streaming rápido. Esto significa que el contenido que subes puede transitar y almacenarse en servidores gestionados por terceros. Nos aseguramos de utilizar proveedores que mantengan estrictas medidas de seguridad, aunque debes ser consciente de que el alojamiento físico de los archivos puede encontrarse fuera de tu país de residencia.
          </p>
        </section>

        <section>
          <h2 className="text-2xl font-semibold text-white mb-4">4. Tus Derechos</h2>
          <p className="mb-4">
            Tienes derecho a:
          </p>
          <ul className="list-disc pl-6 mb-4 space-y-2">
            <li>Acceder a tus datos personales.</li>
            <li>Rectificar datos inexactos.</li>
            <li>Solicitar la eliminación de tu cuenta y todos los vídeos asociados.</li>
            <li>Oponerte al tratamiento de tus datos.</li>
          </ul>
          <p>
            Puedes gestionar la mayoría de estas opciones directamente desde la configuración de tu perfil en la plataforma o contactándonos.
          </p>
        </section>

        <section>
          <h2 className="text-2xl font-semibold text-white mb-4">5. Seguridad</h2>
          <p className="mb-4">
            Implementamos medidas de seguridad técnicas y organizativas para proteger tu información contra acceso no autorizado, alteración, divulgación o destrucción. Las conexiones están cifradas (HTTPS) y las bases de datos están protegidas con políticas de seguridad a nivel de fila (RLS).
          </p>
        </section>
      </div>
    </div>
  );
}
