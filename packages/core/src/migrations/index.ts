import * as migration_20260923_202012_initial_sqlite from './20260923_202012_initial_sqlite'
import * as migration_20260928_174313_media_object_key from './20260928_174313_media_object_key'
import * as migration_20261030_191241_locales_parent_id_indexes from './20261030_191241_locales_parent_id_indexes'
import * as migration_20261030_195918_sizes_to_variants from './20261030_195918_sizes_to_variants'
import * as migration_20261030_200150_payload_v4 from './20261030_200150_payload_v4'
import * as migration_20261104_145319_features_and_lab_content from './20261104_145319_features_and_lab_content'
import * as migration_20261104_154345_schema_batch from './20261104_154345_schema_batch'
import * as migration_20261218_121624_row_ids from './20261218_121624_row_ids'
import * as migration_20261218_121626_sessions_and_media_originals from './20261218_121626_sessions_and_media_originals'
import * as migration_20261218_134050_version_history from './20261218_134050_version_history'
import * as migration_20261218_221341_missing_for_good from './20261218_221341_missing_for_good'
import * as migration_20261220_145856_person_titles_and_roles from './20261220_145856_person_titles_and_roles'
import * as migration_20270102_073638_team_seniority from './20270102_073638_team_seniority'

export const migrations = [
  {
    up: migration_20260923_202012_initial_sqlite.up,
    down: migration_20260923_202012_initial_sqlite.down,
    name: '20260923_202012_initial_sqlite',
  },
  {
    up: migration_20260928_174313_media_object_key.up,
    down: migration_20260928_174313_media_object_key.down,
    name: '20260928_174313_media_object_key',
  },
  {
    up: migration_20261030_191241_locales_parent_id_indexes.up,
    down: migration_20261030_191241_locales_parent_id_indexes.down,
    name: '20261030_191241_locales_parent_id_indexes',
  },
  {
    up: migration_20261030_195918_sizes_to_variants.up,
    down: migration_20261030_195918_sizes_to_variants.down,
    name: '20261030_195918_sizes_to_variants',
  },
  {
    up: migration_20261030_200150_payload_v4.up,
    down: migration_20261030_200150_payload_v4.down,
    name: '20261030_200150_payload_v4',
  },
  {
    up: migration_20261104_145319_features_and_lab_content.up,
    down: migration_20261104_145319_features_and_lab_content.down,
    name: '20261104_145319_features_and_lab_content',
  },
  {
    up: migration_20261104_154345_schema_batch.up,
    down: migration_20261104_154345_schema_batch.down,
    name: '20261104_154345_schema_batch',
  },
  {
    up: migration_20261218_121624_row_ids.up,
    down: migration_20261218_121624_row_ids.down,
    name: '20261218_121624_row_ids',
  },
  {
    up: migration_20261218_121626_sessions_and_media_originals.up,
    down: migration_20261218_121626_sessions_and_media_originals.down,
    name: '20261218_121626_sessions_and_media_originals',
  },
  {
    up: migration_20261218_134050_version_history.up,
    down: migration_20261218_134050_version_history.down,
    name: '20261218_134050_version_history',
  },
  {
    up: migration_20261218_221341_missing_for_good.up,
    down: migration_20261218_221341_missing_for_good.down,
    name: '20261218_221341_missing_for_good',
  },
  {
    up: migration_20261220_145856_person_titles_and_roles.up,
    down: migration_20261220_145856_person_titles_and_roles.down,
    name: '20261220_145856_person_titles_and_roles',
  },
  {
    up: migration_20270102_073638_team_seniority.up,
    down: migration_20270102_073638_team_seniority.down,
    name: '20270102_073638_team_seniority',
  },
]
