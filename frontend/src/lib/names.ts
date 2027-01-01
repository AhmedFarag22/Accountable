/** The same whatever the case and however accents are stored. NFC keeps É whole, so "cafe" doesn't match "Café". */
export const comparable = (text: string) => text.toLowerCase().normalize('NFC')
