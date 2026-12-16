import { ThanosEffect } from './thanos.js';
import { RangerEffect } from './ranger.js';
import { AnimeEffect } from './anime.js';
import { MatrixEffect } from './matrix.js';
import { CrtEffect } from './crt.js';
import { PortalEffect } from './portal.js';
import { ShatterEffect } from './shatter.js';
import { DbzEffect } from './dbz.js';
import { BeamEffect } from './beam.js';
import { BlackHoleEffect } from './blackhole.js';
import { KamuiEffect } from './kamui.js';
import { CrowsEffect } from './crows.js';
import { HollowEffect } from './hollow.js';
import { SlashEffect } from './slash.js';
import { HinokamiEffect } from './hinokami.js';
import { ThunderclapEffect } from './thunderclap.js';
import { SaoEffect } from './sao.js';
import { HiraishinEffect } from './hiraishin.js';

export function createEffect(id) {
  switch (id) {
    case 'thanos':
      return new ThanosEffect();
    case 'ranger':
      return new RangerEffect();
    case 'anime':
      return new AnimeEffect();
    case 'matrix':
      return new MatrixEffect();
    case 'crt':
      return new CrtEffect();
    case 'portal':
      return new PortalEffect();
    case 'shatter':
      return new ShatterEffect();
    case 'dbz':
      return new DbzEffect();
    case 'beam':
      return new BeamEffect();
    case 'blackhole':
      return new BlackHoleEffect();
    case 'kamui':
      return new KamuiEffect();
    case 'crows':
      return new CrowsEffect();
    case 'hollow':
      return new HollowEffect();
    case 'slash':
      return new SlashEffect();
    case 'hinokami':
      return new HinokamiEffect();
    case 'thunderclap':
      return new ThunderclapEffect();
    case 'sao':
      return new SaoEffect();
    case 'hiraishin':
      return new HiraishinEffect();
    default:
      return new ThanosEffect();
  }
}
