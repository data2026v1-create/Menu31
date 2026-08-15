/**
 * ============================================================================
 *  CONFIG.JS — Configuration du front-end QR MENU
 * ============================================================================
 *  ⚠️ À COMPLÉTER OBLIGATOIREMENT :
 *   - API_URL   : l'URL de votre déploiement Google Apps Script (se termine par /exec)
 *   - SITE_URL  : l'URL GitHub Pages une fois le site publié (utilisée pour les QR codes)
 *  Ne jamais mettre de mot de passe ou de clé secrète dans ce fichier :
 *  il est public et visible par n'importe qui sur GitHub Pages.
 * ============================================================================
 */

const CONFIG = {
  // URL de la Web App Apps Script déployée (Deploy > New deployment > Web app)
  API_URL: "https://script.google.com/macros/s/AKfycbzFEiwy08OTQIwKf_Nhj3Rkxz-m24UPTrlnpmpmjfAsEmFjZgpH_cQ1dOm-5y5I2Gr-0Q/exec",

  // URL publique GitHub Pages du projet, utilisée pour générer les QR codes des tables
  // Exemple : "https://username.github.io/QR-MENU/"
  SITE_URL: "URL_GITHUB_PAGES_DU_PROJET",

  // Identifiant du Google Sheet (informatif, la logique vit côté Apps Script)
  SHEET_ID: "1p6LtYifi5oPmyfE5dCl_gzVjy-ri1vT_QInAO8TSg30",

  // Identifiant du restaurant (doit correspondre à la colonne MagasinId dans Sheets)
  MAGASIN_ID: "restaurant_akid",

  // Langue par défaut : "fr" ou "ar"
  DEFAULT_LANGUAGE: "fr",

  // Devise affichée
  CURRENCY: "DA"
};
