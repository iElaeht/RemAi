      // (.*) es un comodín que debe incluir slashes (rutas anidadas como /api/auth/register)
      .replace(/\(.\*\)/g, ".*")