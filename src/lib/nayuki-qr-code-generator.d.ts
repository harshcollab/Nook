declare module "nayuki-qr-code-generator" {
  const qrcodegen: {
    QrCode: {
      encodeText: (
        text: string,
        ecl: { ordinal: number },
      ) => {
        size: number;
        getModule: (x: number, y: number) => boolean;
      };
      Ecc: {
        LOW: { ordinal: number };
        MEDIUM: { ordinal: number };
        QUARTILE: { ordinal: number };
        HIGH: { ordinal: number };
      };
    };
  };
  export default qrcodegen;
}
