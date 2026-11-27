import { useNavigate } from 'react-router-dom';
import homeIcon from './home.svg';

export function HomeButton() {
  const navigate = useNavigate();

  return (
    <button onClick={() => navigate('/', { replace: true })} className="fixed top-[2em] left-[3em] z-40">
      <img className="w-[60px]" src={homeIcon} alt="Дадому" />
    </button>
  );
}
