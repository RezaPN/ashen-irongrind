import type {
  Character,
  CharacterClass,
  ExperienceTier,
  Trainer,
} from '../../../types'
import { useWorldStore } from '../../../store/worldStore'
import { getLevelInfo, type LevelInfo } from '../../../store/progression'

export interface ActiveCharacterContext {
  character: Character
  characterClass: CharacterClass | undefined
  tier: ExperienceTier | undefined
  trainer: Trainer | undefined
  levelInfo: LevelInfo
  accent: string
}

export function useActiveCharacter(): ActiveCharacterContext | null {
  const activeCharacterId = useWorldStore((state) => state.activeCharacterId)
  const characters = useWorldStore((state) => state.characters)
  const classes = useWorldStore((state) => state.classes)
  const tiers = useWorldStore((state) => state.tiers)
  const trainers = useWorldStore((state) => state.trainers)

  const character = characters.find((entry) => entry.id === activeCharacterId)
  if (!character) return null

  const characterClass = classes.find((entry) => entry.id === character.classId)
  const tier = tiers.find((entry) => entry.id === character.tierId)
  const trainer = trainers.find((entry) => entry.id === character.trainerId)

  return {
    character,
    characterClass,
    tier,
    trainer,
    levelInfo: getLevelInfo(character.xp),
    accent: characterClass?.accent ?? '#f26522',
  }
}
