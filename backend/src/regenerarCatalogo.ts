// Regenera catalogo.json a mano (ver docs/catalogo-estatico.md).
// Uso, desde backend/ con el .env apuntando a la base y al Storage reales:
//   npm run regenerar-catalogo
import 'dotenv/config'
import { regenerarCatalogo } from './lib/catalogoEstatico'
import { prisma } from './lib/prisma'

regenerarCatalogo()
    .then((url) => console.log(url ? `catalogo.json actualizado: ${url}` : 'Sin cambios: catalogo.json ya estaba al día.'))
    .catch((err) => {
        console.error(err)
        process.exitCode = 1
    })
    .finally(() => prisma.$disconnect())
