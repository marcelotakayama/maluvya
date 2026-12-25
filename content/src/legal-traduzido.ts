import type { IdiomaTraduzido } from './idiomas.ts';
import type { SecaoLegal } from './legal.ts';

/**
 * Termos e Política em inglês e espanhol, seção por seção e parágrafo por parágrafo na ordem do original
 * (um teste confere a quantidade). Mudou legal.ts? Mude aqui também. A versão é a do original.
 */
type Textos = { titulo: string; secoes: SecaoLegal[] };

export const LEGAL_TRADUZIDO: Record<IdiomaTraduzido, { aviso: string; termos: Textos; privacidade: Textos }> = {
  en: {
    aviso: 'This is a translation to make reading easier. If anything differs, the Portuguese version applies.',
    termos: {
      titulo: 'Terms of Use',
      secoes: [
        {
          titulo: 'What Maluvya is',
          paragrafos: [
            'Maluvya is a free library of yoga, stretching and mobility poses, with step-by-step instructions, the muscles they work and precautions.',
          ],
        },
        {
          titulo: 'Your health comes first',
          paragrafos: [
            'The content is educational. It is not a consultation, a diagnosis or a treatment, and it does not replace guidance from health or physical education professionals.',
            'Read the precautions for each pose. If you have an injury or a health condition, are pregnant or are recovering from surgery, talk to a professional before you practice. Stop if you feel pain, dizziness or shortness of breath.',
          ],
        },
        {
          titulo: 'Your account',
          paragrafos: [
            'On the website, you can see the poses without an account. To practice, build sequences and use the mobile app, you need an account and must be 18 or older. Use an email address of your own, keep your password secret and do not use another person’s account.',
            'You can delete your account whenever you want, in the app itself. We may suspend accounts used to attack the service or harm other people.',
          ],
        },
        {
          titulo: 'Use of the content',
          paragrafos: [
            'You may use the texts and illustrations to practice and to teach classes. Copying the library, or selling the content or the character, requires permission.',
          ],
        },
        {
          titulo: 'What you show to other people, and support',
          paragrafos: [
            'You can create a public profile, with a name and an introduction. Do not impersonate anyone or include links, contact details, advertising or insults. Maluvya may hide profiles that break this rule.',
            'Teachers can send a sequence by link. Anyone who receives the link and has an account sees the sequence and can save a copy. Turning the link off does not delete the copies.',
            'Teachers can submit sequences to be shown to everyone, with their name. Maluvya approves each one first, and may reject it or take it down. Only publish what is yours. Anyone who saved a copy keeps it even if the original is taken down.',
            'Use support to talk about Maluvya. Do not send advertising, threats or files unrelated to the ticket. People who abuse it may have support suspended for a while.',
          ],
        },
        {
          titulo: 'Availability and changes',
          paragrafos: [
            'The service is free and may be unavailable or change. Nothing in these Terms takes away rights that the law guarantees you.',
            'If the Terms change, the app shows the new version and asks you to accept it before you continue.',
          ],
        },
        { titulo: 'Contact', paragrafos: ['Questions about these Terms: {contato}.'] },
      ],
    },
    privacidade: {
      titulo: 'Privacy Policy',
      secoes: [
        {
          titulo: 'What data we keep',
          paragrafos: [
            'From your account: name, email and password. The password is stored only as a hash, a code that cannot be read back.',
            'From what you accepted: your confirmation that you are 18 or older and the versions of the Terms and of this Policy that you accepted, with the date. We do not ask for your date of birth.',
            'From your use: the sequences you create (name, poses and times) and the poses and sequences you mark as favorites.',
            'From what you are looking for: your answers about goal, place and time and your weekly goal, which are optional and only adjust what appears on the home screen. We also keep the language you use, for the screens and the emails.',
            'From the poses: the notes you write on them. Only you can see them. Do not write health data there, or data about other people.',
            'From your practices: what you practiced, the day, how long it took and how many poses you did, to show your history. Only you can see it. You can delete one practice or all of them, or turn the history off, whenever you want. If you answer whether a practice helped, the answer is kept with the practice, and Maluvya sees only the sum of everyone’s answers.',
            'From your public profile, only if you create one: the name and introduction you write and your role (student, teacher or admin). Anyone with an account who opens the profile sees this data, never your email.',
            'From support: the tickets you open, with messages, attached files, app version and type of device. We also use this data to recognize spam. Do not send passwords, health data or documents.',
            'If you are a teacher and publish sequences: their content and your name, which appear to everyone with an account. If you send a sequence by link, anyone with the link and an account sees its content and your name.',
            'From the people who run Maluvya: what they did in the admin panel (such as opening a ticket or approving a sequence) and the key of the two-step verification app.',
            'For security: IP address, type of device or browser and the time of each sign-in. To stop repeated password attempts, we also keep a code derived from the email and the IP address.',
            'We do not ask for health data, we do not show ads and we do not track you on other websites or apps.',
          ],
        },
        {
          titulo: 'What we use it for',
          paragrafos: [
            'To answer your tickets, create and maintain your account, show your practice history and your notes and send security codes and notices by email (performance of the contract), to protect accounts against intrusion (legitimate interest) and to comply with legal obligations.',
            'The answers about what you are looking for, the goal, the answer about the practice and the public profile depend on your choice (consent). You can change your mind in the app: clear the answers or hide the profile.',
          ],
        },
        {
          titulo: 'Who we share it with',
          paragrafos: [
            'We do not sell your data. It goes only through the services that make Maluvya work: database, files and sign-in, hosting and email delivery. These services may keep data outside Brazil, with the safeguards that the law requires.',
            'When you create or change a password, we check whether it has appeared in data breaches using the Have I Been Pwned service. It receives only a piece of a code made from the password, never the password or your email.',
          ],
        },
        {
          titulo: 'For how long',
          paragrafos: [
            'For as long as the account exists. When you delete your account, its data leaves the database right away, and the backups are deleted as they expire.',
            'Turning the history off stops new practices from being saved. The ones already saved stay until you delete them.',
            'Files attached to tickets are deleted soon after the account, usually within minutes. A file that was sent and not used is removed in about 1 day. A ticket that has been waiting for you for 14 days, or that is already solved, is closed but stays in your history.',
            'Sign-ups that do not confirm the email are deleted after 7 days. Records of access attempts are deleted after 1 day. The record of what administrators do in the panel is deleted after 1 year.',
          ],
        },
        {
          titulo: 'Your rights',
          paragrafos: [
            'In the app, under Your account, you can correct your name and email, download a copy of your data and delete the account. For other requests provided for in the Brazilian data protection law (LGPD), such as information about how the data is used, write to {contato}. You can also complain to the Brazilian data protection authority (ANPD).',
          ],
        },
        {
          titulo: 'On your device',
          paragrafos: [
            'On the web, we use only the cookies needed to keep you signed in. The browser also keeps your choices of appearance, language and sound. On the phone, the session is kept encrypted on the device. A copy of your sequences, your favorites, your notes and your history also stays there, so that it works without internet.',
            'Practice reminders stay only on your phone. The copies and the reminders are deleted when you sign out.',
          ],
        },
        {
          titulo: 'Contact and changes',
          paragrafos: [
            'Responsible for the data: Maluvya, {contato}. If this Policy changes, the app shows the new version and asks you to accept it before you continue.',
          ],
        },
      ],
    },
  },
  es: {
    aviso: 'Esta es una traducción para facilitar la lectura. Si hay alguna diferencia, vale la versión en portugués.',
    termos: {
      titulo: 'Términos de Uso',
      secoes: [
        {
          titulo: 'Qué es Maluvya',
          paragrafos: [
            'Maluvya es una biblioteca gratuita de posturas de yoga, estiramiento y movilidad, con paso a paso, músculos trabajados y cuidados.',
          ],
        },
        {
          titulo: 'Tu salud es lo primero',
          paragrafos: [
            'El contenido es educativo. No es una consulta, un diagnóstico ni un tratamiento, y no sustituye la orientación de profesionales de la salud o de la educación física.',
            'Lee los cuidados de cada postura. Si tienes alguna lesión o condición de salud, estás embarazada o te recuperas de una cirugía, habla con un profesional antes de practicar. Detente si sientes dolor, mareo o falta de aire.',
          ],
        },
        {
          titulo: 'Tu cuenta',
          paragrafos: [
            'En el sitio web puedes ver las posturas sin cuenta. Para practicar, armar secuencias y usar la app del celular, necesitas una cuenta y tener 18 años o más. Usa un correo tuyo, mantén tu contraseña en secreto y no uses la cuenta de otra persona.',
            'Puedes eliminar la cuenta cuando quieras, en la propia app. Podemos suspender cuentas usadas para atacar el servicio o perjudicar a otras personas.',
          ],
        },
        {
          titulo: 'Uso del contenido',
          paragrafos: [
            'Puedes usar los textos y las ilustraciones para practicar y para dar clases. Copiar la biblioteca, o vender el contenido o el personaje, requiere autorización.',
          ],
        },
        {
          titulo: 'Lo que muestras a otras personas y la atención',
          paragrafos: [
            'Puedes crear un perfil público, con nombre y presentación. No te hagas pasar por otra persona ni pongas enlaces, contactos, publicidad u ofensas. Maluvya puede ocultar los perfiles que no cumplan esto.',
            'Los profesores pueden enviar una secuencia por enlace. Quien recibe el enlace y tiene cuenta ve la secuencia y puede guardar una copia. Desactivar el enlace no borra las copias.',
            'Los profesores pueden enviar secuencias para que aparezcan para todos, con su nombre. Maluvya aprueba cada una antes, y puede rechazarla o retirarla. Publica solo lo que es tuyo. Quien haya guardado una copia la conserva aunque la original se retire.',
            'Usa la atención para hablar de Maluvya. No envíes publicidad, amenazas ni archivos que no tengan relación con la solicitud. A quien abuse se le puede suspender la atención por un tiempo.',
          ],
        },
        {
          titulo: 'Disponibilidad y cambios',
          paragrafos: [
            'El servicio es gratuito y puede dejar de estar disponible o cambiar. Nada en estos Términos elimina los derechos que la ley te garantiza.',
            'Si los Términos cambian, la app muestra la nueva versión y pide tu aceptación antes de continuar.',
          ],
        },
        { titulo: 'Contacto', paragrafos: ['Dudas sobre estos Términos: {contato}.'] },
      ],
    },
    privacidade: {
      titulo: 'Política de Privacidad',
      secoes: [
        {
          titulo: 'Qué datos guardamos',
          paragrafos: [
            'De la cuenta: nombre, correo y contraseña. La contraseña se guarda solo como hash, un código que no permite volver a leerla.',
            'De lo que aceptaste: la confirmación de que tienes 18 años o más y las versiones de los Términos y de esta Política que aceptaste, con la fecha. No pedimos tu fecha de nacimiento.',
            'Del uso: las secuencias que creas (nombre, posturas y tiempos) y las posturas y secuencias que marcas como favoritas.',
            'De lo que buscas: las respuestas sobre objetivo, lugar y tiempo y tu meta de la semana, que son opcionales y solo ajustan lo que aparece en el inicio. También guardamos el idioma que usas, para las pantallas y los correos.',
            'De las posturas: las notas que escribes en ellas. Solo tú las ves. No escribas allí datos de salud ni de otras personas.',
            'De tus prácticas: lo que practicaste, el día, la duración y cuántas posturas hiciste, para mostrar tu historial. Solo tú lo ves. Puedes borrar una práctica o todas, o desactivar el historial, cuando quieras. Si respondes si una práctica te ayudó, la respuesta queda con la práctica, y Maluvya ve solo la suma de las respuestas de todos.',
            'De tu perfil público, solo si creas uno: el nombre y la presentación que escribas y tu función (alumno, profesor o admin). Quien tiene cuenta y abre el perfil ve estos datos, nunca tu correo.',
            'De la atención: las solicitudes que abres, con mensajes, archivos adjuntos, versión de la app y tipo de dispositivo. También usamos estos datos para reconocer spam. No envíes contraseñas, datos de salud ni documentos.',
            'Si eres profesor y publicas secuencias: su contenido y tu nombre, que aparecen para todas las personas con cuenta. Si envías una secuencia por enlace, quien tiene el enlace y una cuenta ve su contenido y tu nombre.',
            'De quienes administran Maluvya: lo que hicieron en el panel (como abrir una solicitud o aprobar una secuencia) y la clave de la aplicación de verificación en dos pasos.',
            'De seguridad: dirección IP, tipo de dispositivo o navegador y hora de los accesos a la cuenta. Para frenar intentos repetidos de contraseña, guardamos también un código derivado del correo y de la IP.',
            'No pedimos datos de salud, no mostramos anuncios y no te rastreamos en otros sitios o apps.',
          ],
        },
        {
          titulo: 'Para qué los usamos',
          paragrafos: [
            'Para responder tus solicitudes, crear y mantener tu cuenta, mostrar tu historial de prácticas y tus notas y enviar códigos y avisos de seguridad por correo (ejecución del contrato), para proteger las cuentas contra intrusiones (interés legítimo) y para cumplir obligaciones legales.',
            'Las respuestas sobre lo que buscas, la meta, la respuesta sobre la práctica y el perfil público dependen de tu elección (consentimiento). Puedes cambiar de idea en la app: desmarcar las respuestas u ocultar el perfil.',
          ],
        },
        {
          titulo: 'Con quién los compartimos',
          paragrafos: [
            'No vendemos tus datos. Pasan solo por los servicios que hacen funcionar Maluvya: base de datos, archivos e inicio de sesión, alojamiento y envío de correos. Esos servicios pueden guardar datos fuera de Brasil, con las garantías que exige la ley.',
            'Al crear o cambiar una contraseña, comprobamos si ya apareció en filtraciones usando el servicio Have I Been Pwned. Recibe solo un fragmento de un código de la contraseña, nunca la contraseña ni tu correo.',
          ],
        },
        {
          titulo: 'Durante cuánto tiempo',
          paragrafos: [
            'Mientras exista la cuenta. Al eliminar la cuenta, sus datos salen de la base de datos al instante, y las copias de seguridad se borran a medida que vencen.',
            'Desactivar el historial deja de guardar prácticas nuevas. Las que ya están guardadas permanecen hasta que las borres.',
            'Los archivos adjuntos a las solicitudes se borran poco después de la cuenta, en general en minutos. Un archivo enviado y no usado se borra en cerca de 1 día. Una solicitud que lleva 14 días esperándote, o ya resuelta, se cierra, pero sigue en tu historial.',
            'Los registros que no confirman el correo se borran después de 7 días. Los registros de intentos de acceso se borran después de 1 día. El registro de lo que hacen los administradores en el panel se borra después de 1 año.',
          ],
        },
        {
          titulo: 'Tus derechos',
          paragrafos: [
            'En la app, en Tu cuenta, puedes corregir tu nombre y tu correo, descargar una copia de tus datos y eliminar la cuenta. Para otras solicitudes previstas en la ley brasileña de protección de datos (LGPD), como información sobre el uso de los datos, escribe a {contato}. También puedes reclamar ante la autoridad brasileña de protección de datos (ANPD).',
          ],
        },
        {
          titulo: 'En tu dispositivo',
          paragrafos: [
            'En la web, usamos solo las cookies necesarias para mantener tu sesión. El navegador también guarda tus elecciones de apariencia, de idioma y de sonido. En el celular, la sesión se guarda cifrada en el dispositivo. También queda en él una copia de tus secuencias, tus favoritos, tus notas y tu historial, para funcionar sin internet.',
            'Los recordatorios de práctica quedan solo en tu celular. Las copias y los recordatorios se borran cuando cierras la sesión.',
          ],
        },
        {
          titulo: 'Contacto y cambios',
          paragrafos: [
            'Responsable de los datos: Maluvya, {contato}. Si esta Política cambia, la app muestra la nueva versión y pide tu aceptación antes de continuar.',
          ],
        },
      ],
    },
  },
};
