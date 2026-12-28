/** Zveřejněná hra na úvodní stránce. */
export interface GameCard { code: string; running: boolean; name: string; people: number; room: number; noTv: boolean; round: number; rounds: number }
export interface Live { running: number; open: GameCard[] }
/** Hra v soukromém seznamu provozovatele, i nezveřejněná. */
export interface LiveGame extends GameCard { at: number }
