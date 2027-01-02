/**
 * La expresión con la que `check-i18n` y `check-rubros` reconocen que un texto nombra facturas o nota fiscal.
 *
 * Va por raíces, para que entren también «faturei», «faturar» o «faturação». El `(?<!manu)` deja afuera a
 * «manufacturing», «manufactura» y «manufatura», que llevan la raíz adentro y no hablan de facturas.
 */
export const NOMBRA_FACTURA = /(?<!manu)(factur|fatur)|invoic|nota fiscal/i;
