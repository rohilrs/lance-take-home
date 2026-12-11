import { Icon } from './Icon';

// Same two tabs as the housekeeper sees today. Messages is not part of this MVP.
export function TabBar() {
  return (
    <nav className="tabbar" aria-label="Main">
      <button type="button" className="tab" disabled>
        <Icon name="message" size={24} />
        Messages
      </button>
      <button type="button" className="tab tab-on" aria-current="page">
        <Icon name="list" size={24} />
        My rooms
      </button>
    </nav>
  );
}
