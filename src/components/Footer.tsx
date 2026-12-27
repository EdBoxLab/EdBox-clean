
import React from 'react';

const Footer = () => {
  return (
    <footer className="bg-gray-200 dark:bg-muted p-3 sm:p-4 text-center">
      <p className="text-xs sm:text-sm text-muted-foreground dark:text-muted-foreground">&copy; {new Date().getFullYear()} EdBox. All rights reserved.</p>
    </footer>
  );
};

export default Footer;
