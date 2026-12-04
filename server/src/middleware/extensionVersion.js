import { EXTENSION_VERSION } from '../constants.js';

// Must match the header sent by extension/lib/api.js.
const VERSION_HEADER = 'x-extension-version';

// Refuses API requests from a Chrome extension whose version is not exactly
// EXTENSION_VERSION. Extension requests are recognised by the version header
// (current builds) or by a chrome-extension:// Origin (builds from before this
// check, which send no header). Web client requests have neither and pass through.
export function requireExtensionVersion(req, res, next) {
  const version = req.get(VERSION_HEADER);
  const fromExtension = version !== undefined || /^chrome-extension:\/\//.test(req.get('origin') || '');
  if (!fromExtension || version === EXTENSION_VERSION) return next();

  const installed = version ? `v${version}` : 'an old version';
  res.status(426).json({
    code: 'EXTENSION_VERSION_MISMATCH',
    requiredVersion: EXTENSION_VERSION,
    message: `Your ResumeIQ extension (${installed}) is no longer supported. Please remove it and install v${EXTENSION_VERSION}.`,
  });
}
